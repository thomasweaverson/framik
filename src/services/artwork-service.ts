import type { Artwork, ArtworkProvider } from '../types/artwork';
import { isArtworkAllowed } from './content-policy';
import { loadImage } from './http';
import { metProvider } from './providers/met';
import { openverseProvider } from './providers/openverse';
import { wikimediaProvider } from './providers/wikimedia';

const providers: ArtworkProvider[] = [
  wikimediaProvider,
  metProvider,
  openverseProvider,
];

const seen = new Set<string>();
let providerCursor = Math.floor(Math.random() * providers.length);

/** Give up on a single metadata lookup after this long and move on. */
const LOOKUP_DEADLINE_MS = 11000;
const PREVIEW_TIMEOUT_MS = 6000;
const FULL_TIMEOUT_MS = 20000;

export async function getRandomArtwork(signal?: AbortSignal): Promise<Artwork> {
  const failures: string[] = [];
  const deadline = Date.now() + LOOKUP_DEADLINE_MS;
  const maxAttempts = providers.length * 2;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (signal?.aborted) throw new DOMException('Request aborted', 'AbortError');
    if (failures.length > 0 && Date.now() >= deadline) break;

    const provider = providers[providerCursor % providers.length];
    providerCursor += 1;

    try {
      const artwork = await provider.getRandomArtwork(signal);
      // Safety net for every adapter, including future ones.
      if (!isArtworkAllowed(artwork)) {
        failures.push(`${provider.name}: excluded by content policy`);
        continue;
      }
      if (seen.has(artwork.id)) continue;
      seen.add(artwork.id);
      if (seen.size > 400) seen.clear();
      return artwork;
    } catch (error) {
      if (signal?.aborted) throw error;
      failures.push(`${provider.name}: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  throw new Error(failures.join('; ') || 'No new images are available right now');
}

/**
 * Verify a queued candidate with its small preview only. This keeps the
 * buffer warm without downloading full-resolution files the user may never see.
 */
export async function preloadPreview(artwork: Artwork): Promise<void> {
  if (!artwork.thumbnailUrl) return;
  await loadImage(artwork.thumbnailUrl, { timeoutMs: PREVIEW_TIMEOUT_MS, priority: 'low' });
}

/** Speculatively warm the next full-size image while the current one is viewed. */
export function preloadFullArtwork(artwork: Artwork): Promise<void> {
  return loadImage(artwork.imageUrl, { timeoutMs: FULL_TIMEOUT_MS, priority: 'low' });
}
