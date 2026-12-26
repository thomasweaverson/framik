export interface ImageDimensions {
  width: number;
  height: number;
}

const REQUEST_TIMEOUT_MS = 7000;

const dimensionsCache = new Map<string, ImageDimensions>();
const fileSizeCache = new Map<string, number>();
const pendingFileSizeRequests = new Map<string, Promise<number | null>>();

const isPositiveByteCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

export function rememberImageDimensions(url: string, dimensions: ImageDimensions): void {
  if (!url) return;
  if (!Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height)) return;
  if (dimensions.width <= 0 || dimensions.height <= 0) return;
  dimensionsCache.set(url, { width: dimensions.width, height: dimensions.height });
}

export function getCachedImageDimensions(url: string): ImageDimensions | null {
  return dimensionsCache.get(url) ?? null;
}

/** Returns `undefined` while the file size has not been measured successfully yet. */
export function getCachedImageFileSize(url: string): number | undefined {
  return fileSizeCache.get(url);
}

function readResourceTimingSize(url: string): number | null {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByName !== 'function') {
    return null;
  }

  try {
    const entries = performance.getEntriesByName(url, 'resource') as PerformanceResourceTiming[];
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const entry = entries[index];
      const size = entry.encodedBodySize > 0 ? entry.encodedBodySize : entry.decodedBodySize;
      if (isPositiveByteCount(size)) return size;
    }
  } catch {
    // Resource Timing is only an optional free hint.
  }

  return null;
}

/**
 * Uses the browser's own transfer statistics when the image host allows them
 * (same-origin or Timing-Allow-Origin). This avoids an extra request for the
 * image that is already on screen.
 */
export function rememberResourceTimingSize(url: string): number | null {
  if (!url) return null;

  const cached = fileSizeCache.get(url);
  if (cached !== undefined) return cached;

  const timingSize = readResourceTimingSize(url);
  if (timingSize !== null) {
    fileSizeCache.set(url, timingSize);
    return timingSize;
  }

  return null;
}

export function getImageFileSize(url: string): Promise<number | null> {
  if (!url) return Promise.resolve(null);

  const cached = fileSizeCache.get(url);
  if (cached !== undefined) return Promise.resolve(cached);

  const timingSize = rememberResourceTimingSize(url);
  if (timingSize !== null) return Promise.resolve(timingSize);

  const pending = pendingFileSizeRequests.get(url);
  if (pending) return pending;

  const request = (async () => {
    try {
      const bytes = await measureFileSize(url);
      // Only successful measurements are cached: a timeout or blocked host
      // should be retried the next time the panel is opened.
      if (bytes !== null) fileSizeCache.set(url, bytes);
      return bytes;
    } finally {
      pendingFileSizeRequests.delete(url);
    }
  })();
  pendingFileSizeRequests.set(url, request);
  return request;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response | null> {
  if (timeoutMs <= 0) return null;

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    timeoutMs,
  );

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseContentLength(response: Response): number | null {
  if (!response.ok) return null;
  const header = response.headers.get('Content-Length');
  if (!header) return null;
  const bytes = Number(header);
  return isPositiveByteCount(bytes) ? bytes : null;
}

async function measureWithHead(url: string, timeoutMs: number): Promise<number | null> {
  const response = await fetchWithTimeout(
    url,
    { method: 'HEAD', mode: 'cors', credentials: 'omit' },
    timeoutMs,
  );
  if (!response) return null;
  return parseContentLength(response);
}

/**
 * Some hosts reject HEAD or omit Content-Length on it. A single-byte range
 * request gets the same total from Content-Range without downloading the file.
 */
async function measureWithRange(url: string, timeoutMs: number): Promise<number | null> {
  const response = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      headers: { Range: 'bytes=0-0' },
    },
    timeoutMs,
  );
  if (!response) return null;

  const cancelBody = () => {
    void response.body?.cancel().catch(() => undefined);
  };

  if (response.status === 206) {
    cancelBody();
    const contentRange = response.headers.get('Content-Range');
    if (!contentRange) return null;
    const match = contentRange.match(/\/(\d+)\s*$/);
    if (!match) return null;
    const bytes = Number(match[1]);
    return isPositiveByteCount(bytes) ? bytes : null;
  }

  cancelBody();
  if (response.status !== 200) return null;
  return parseContentLength(response);
}

async function measureFileSize(url: string): Promise<number | null> {
  const deadline = Date.now() + REQUEST_TIMEOUT_MS;
  const headSize = await measureWithHead(url, deadline - Date.now());
  if (headSize !== null) return headSize;
  return measureWithRange(url, deadline - Date.now());
}

export function formatDimensions(dimensions: ImageDimensions): string {
  return `${dimensions.width} × ${dimensions.height} px`;
}

export function formatFileSize(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
