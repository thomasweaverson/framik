/**
 * Holds decoded full-size images for the photos directly behind the current
 * one. Keeping the HTMLImageElement alive prevents the browser from evicting
 * or re-decoding them, so going Back is instant while the window stays small.
 */

const MAX_RETAINED = 6;
const LOAD_TIMEOUT_MS = 20000;

interface CacheEntry {
  image: HTMLImageElement;
  ready: boolean;
  failed: boolean;
  promise: Promise<void>;
  cancel: () => void;
}

const entries = new Map<string, CacheEntry>();
let warmToken = 0;

function releaseEntry(url: string): void {
  const entry = entries.get(url);
  if (!entry) return;
  entries.delete(url);
  entry.cancel();
  entry.image.onload = null;
  entry.image.onerror = null;
  entry.image.src = '';
}

function createEntry(url: string): CacheEntry {
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = 'low';

  const entry: CacheEntry = {
    image,
    ready: false,
    failed: false,
    promise: Promise.resolve(),
    cancel: () => {},
  };

  entry.promise = new Promise<void>((resolve, reject) => {
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (error) {
        entry.failed = true;
        reject(error);
      } else {
        entry.ready = true;
        resolve();
      }
    };

    const timer = window.setTimeout(
      () => finish(new Error('Image request timed out')),
      LOAD_TIMEOUT_MS,
    );

    entry.cancel = () => finish(new Error('Image released'));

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
    image.src = url;

    if (image.complete && image.naturalWidth > 0) {
      finish();
    }
  });

  entry.promise.catch(() => undefined);
  return entry;
}

/** Resolves once the image is decoded and retained; retries failed URLs. */
export function loadRecentImage(url: string): Promise<void> {
  if (!url) return Promise.reject(new Error('Image URL is missing'));

  const existing = entries.get(url);
  if (existing) {
    if (existing.ready) return Promise.resolve();
    if (!existing.failed) return existing.promise;
    releaseEntry(url);
  }

  while (entries.size >= MAX_RETAINED) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    releaseEntry(oldest);
  }

  const entry = createEntry(url);
  entries.set(url, entry);
  return entry.promise;
}

export function isRecentImageReady(url: string): boolean {
  return entries.get(url)?.ready === true;
}

/**
 * Keeps exactly the given URLs (nearest first) and warms the missing ones in
 * the background, releasing and clearing anything outside the new window.
 */
export function retainRecentImages(urls: string[]): void {
  const desired = Array.from(new Set(urls.filter(Boolean))).slice(0, MAX_RETAINED);
  const keep = new Set(desired);

  for (const url of Array.from(entries.keys())) {
    if (!keep.has(url)) releaseEntry(url);
  }

  const token = (warmToken += 1);
  void (async () => {
    for (const url of desired) {
      if (token !== warmToken) return;
      if (isRecentImageReady(url)) continue;
      try {
        await loadRecentImage(url);
      } catch {
        // Failed images stay out of the retained window; returning to one
        // will retry loading it on demand.
      }
    }
  })();
}

export function clearRecentImages(): void {
  warmToken += 1;
  for (const url of Array.from(entries.keys())) releaseEntry(url);
}
