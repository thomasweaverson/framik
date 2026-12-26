import type { ArtworkProvider } from '../../types/artwork';
import { topics } from '../../data/topics';
import { isBlockedContent } from '../content-policy';
import { fetchJson } from '../http';

interface OpenverseItem {
  id: string;
  title?: string;
  creator?: string;
  url?: string;
  thumbnail?: string;
  foreign_landing_url?: string;
  license?: string;
  license_version?: string;
  source?: string;
  description?: string;
  filesize?: number;
  tags?: Array<{ name?: string }>;
}

interface OpenverseResponse {
  results?: OpenverseItem[];
}

const cleanText = (value?: string) =>
  value?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Openverse's preview proxy is rate-limited and sometimes slow. Flickr gives
 * us direct static renditions, so derive a ~320px preview from the full URL
 * when possible — it is tiny, fast and safe to use as a blur-up placeholder.
 */
function flickrPreview(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/^(https:\/\/(?:live|farm\d+)\.staticflickr\.com\/.+)_[a-z]\.(jpe?g|png)$/i);
  if (!match) return undefined;
  return `${match[1]}_n.${match[2]}`;
}

export const openverseProvider: ArtworkProvider = {
  name: 'Openverse',
  async getRandomArtwork(signal) {
    // Occasionally a whole page is blocked (one prolific uploader can fill it).
    // A different topic/page on the second pass keeps the provider productive.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const topic = topics[Math.floor(Math.random() * topics.length)];
      const page = Math.floor(Math.random() * 8) + 1;
      const params = new URLSearchParams({
        q: topic,
        // Restrict to public-domain works to match the rest of the archive.
        license: 'cc0,pdm',
        mature: 'false',
        page_size: '20',
        page: String(page),
      });
      const data = await fetchJson<OpenverseResponse>(
        `https://api.openverse.org/v1/images/?${params}`,
        { signal },
      );
      const items = (data.results ?? [])
        .filter((item) => item.url && item.thumbnail)
        // Filter per result so one blocked creator cannot take over a topic page.
        .filter(
          (item) =>
            !isBlockedContent({
              title: cleanText(item.title),
              creator: cleanText(item.creator),
              description: cleanText(item.description),
              sourceUrl: item.foreign_landing_url,
              tags: (item.tags ?? []).map((tag) => tag.name ?? '').filter(Boolean),
            }),
        );
      if (!items.length) continue;

      const item = items[Math.floor(Math.random() * items.length)];
      const license = [item.license?.toUpperCase(), item.license_version].filter(Boolean).join(' ');
      const fileSizeBytes =
        typeof item.filesize === 'number' && Number.isFinite(item.filesize) && item.filesize > 0
          ? item.filesize
          : undefined;

      return {
        id: `openverse-${item.id}`,
        imageUrl: item.url!,
        thumbnailUrl: flickrPreview(item.url) ?? item.thumbnail,
        title: cleanText(item.title) || 'Untitled',
        creator: cleanText(item.creator),
        description: cleanText(item.description),
        source: 'Openverse',
        sourceUrl: item.foreign_landing_url || item.url!,
        license: license ? `${license} · ${item.source ?? 'Openverse'}` : undefined,
        fileSizeBytes,
      };
    }

    throw new Error('No Openverse images found');
  },
};
