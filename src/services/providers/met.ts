import type { Artwork, ArtworkProvider } from '../../types/artwork';
import { topics } from '../../data/topics';
import { isArtworkAllowed } from '../content-policy';
import { fetchJson } from '../http';

interface MetObject {
  objectID: number;
  title?: string;
  artistDisplayName?: string;
  objectDate?: string;
  culture?: string;
  medium?: string;
  objectURL?: string;
  primaryImage?: string;
  primaryImageSmall?: string;
  isPublicDomain?: boolean;
  creditLine?: string;
  objectName?: string;
}

interface MetSearchResponse { objectIDs?: number[] }

const DEPARTMENTS = [19, 19, 9, 11, 6, 1, 14];
const PARALLEL_LOOKUPS = 4;
const LOOKUP_ROUNDS = 2;

function pickRandom<T>(items: T[], count: number): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (pool.length && picked.length < count) {
    const index = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

function toArtwork(item: MetObject): Artwork {
  return {
    id: `met-${item.objectID}`,
    imageUrl: item.primaryImage!,
    thumbnailUrl: item.primaryImageSmall,
    title: item.title || item.objectName || 'Untitled',
    creator: item.artistDisplayName || item.culture,
    date: item.objectDate,
    medium: item.medium,
    source: 'The Met',
    sourceUrl: item.objectURL || `https://www.metmuseum.org/art/collection/search/${item.objectID}`,
    license: 'CC0 — Public Domain',
    creditLine: item.creditLine,
  };
}

export const metProvider: ArtworkProvider = {
  name: 'The Met',
  async getRandomArtwork(signal) {
    // The previous implementation pulled every object ID in four departments
    // (a multi-megabyte payload) before each image. A scoped search returns a
    // small page of candidates immediately.
    const topic = topics[Math.floor(Math.random() * topics.length)];
    const departmentId = DEPARTMENTS[Math.floor(Math.random() * DEPARTMENTS.length)];
    const params = new URLSearchParams({
      hasImages: 'true',
      // Drop the "photography" suffix: The Met indexes subjects, not this app's
      // topic list, so the broader keyword yields far more usable records.
      q: topic.replace(/\s*photography$/i, ''),
      departmentId: String(departmentId),
      limit: '40',
      offset: '0',
    });
    const search = await fetchJson<MetSearchResponse>(
      // The v1 search endpoint was retired in October 2026.
      `https://collectionapi.metmuseum.org/public/collection/v1.1/search?${params}`,
      { signal },
    );
    const ids = search.objectIDs ?? [];
    if (!ids.length) throw new Error('The Met search returned no images');

    // Fetch small batches concurrently and keep the first usable record.
    for (let round = 0; round < LOOKUP_ROUNDS; round += 1) {
      const candidates = await Promise.allSettled(
        pickRandom(ids, PARALLEL_LOOKUPS).map((id) =>
          fetchJson<MetObject>(
            `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`,
            { signal },
          ),
        ),
      );
      const usable = candidates
        .filter((result): result is PromiseFulfilledResult<MetObject> => result.status === 'fulfilled')
        .map((result) => result.value)
        .filter((item) => item.isPublicDomain && item.primaryImage)
        .map(toArtwork)
        .filter(isArtworkAllowed);

      if (usable.length) {
        return usable[Math.floor(Math.random() * usable.length)];
      }
    }

    throw new Error('Could not find a public-domain image in The Met');
  },
};
