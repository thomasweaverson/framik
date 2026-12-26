export interface ImageDimensions {
  width: number;
  height: number;
}

const HEAD_TIMEOUT_MS = 7000;

const dimensionsCache = new Map<string, ImageDimensions>();
const fileSizeCache = new Map<string, number | null>();
const pendingFileSizeRequests = new Map<string, Promise<number | null>>();

export function rememberImageDimensions(url: string, dimensions: ImageDimensions): void {
  if (!url) return;
  if (!Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height)) return;
  if (dimensions.width <= 0 || dimensions.height <= 0) return;
  dimensionsCache.set(url, { width: dimensions.width, height: dimensions.height });
}

export function getCachedImageDimensions(url: string): ImageDimensions | null {
  return dimensionsCache.get(url) ?? null;
}

/** Returns `undefined` while the file size has not been measured yet. */
export function getCachedImageFileSize(url: string): number | null | undefined {
  return fileSizeCache.get(url);
}

export function getImageFileSize(url: string): Promise<number | null> {
  if (!url) return Promise.resolve(null);
  if (fileSizeCache.has(url)) return Promise.resolve(fileSizeCache.get(url) ?? null);

  const pending = pendingFileSizeRequests.get(url);
  if (pending) return pending;

  const request = measureFileSize(url).then((bytes) => {
    fileSizeCache.set(url, bytes);
    pendingFileSizeRequests.delete(url);
    return bytes;
  });
  pendingFileSizeRequests.set(url, request);
  return request;
}

async function measureFileSize(url: string): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    HEAD_TIMEOUT_MS,
  );

  try {
    const response = await fetch(url, {
      method: 'HEAD',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const header = response.headers.get('Content-Length');
    if (!header) return null;

    const bytes = Number(header);
    if (!Number.isFinite(bytes) || bytes <= 0) return null;
    return bytes;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function formatDimensions(dimensions: ImageDimensions): string {
  return `${dimensions.width} × ${dimensions.height} px`;
}

export function formatFileSize(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
