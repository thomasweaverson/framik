const DEFAULT_TIMEOUT = 7000;

export class HttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

interface TimedSignal {
  signal: AbortSignal;
  cleanup: () => void;
}

function createTimedSignal(signal: AbortSignal | null | undefined, timeoutMs: number): TimedSignal {
  const controller = new AbortController();

  const forwardAbort = () => controller.abort(signal?.reason);
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener('abort', forwardAbort, { once: true });

  const timer = setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forwardAbort);
    },
  };
}

/**
 * Fetch JSON with a hard timeout. Provider calls used to hang indefinitely
 * when a museum API stalled, which blocked the whole gallery queue.
 */
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT,
): Promise<T> {
  const { signal, cleanup } = createTimedSignal(init.signal, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal });
    if (!response.ok) {
      throw new HttpError(`Request failed with status ${response.status}`, response.status);
    }
    return (await response.json()) as T;
  } finally {
    cleanup();
  }
}

export interface ImageLoadOptions {
  timeoutMs?: number;
  priority?: 'high' | 'low' | 'auto';
}

/**
 * Decode an image off-screen before it is used by the UI. Resolves only when
 * the bytes are available and decoded, so revealing the image never janks.
 */
export function loadImage(src: string, options: ImageLoadOptions = {}): Promise<void> {
  const { timeoutMs = 15000, priority = 'low' } = options;

  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('Image URL is missing'));
      return;
    }

    const image = new Image();
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (error) reject(error);
      else resolve();
    };

    const timer = setTimeout(() => finish(new Error('Image request timed out')), timeoutMs);

    image.decoding = 'async';
    image.fetchPriority = priority;
    image.onload = () => {
      if (typeof image.decode !== 'function') {
        finish();
        return;
      }
      image
        .decode()
        .catch(() => undefined)
        .finally(() => finish());
    };
    image.onerror = () => finish(new Error('Image failed to load'));
    image.src = src;

    if (image.complete && image.naturalWidth > 0) {
      finish();
    }
  });
}
