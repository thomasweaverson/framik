import type { ArtworkProvider } from '../../types/artwork';
import { topics } from '../../data/topics';
import { isBlockedContent } from '../content-policy';
import { fetchJson } from '../http';

type CommonsPage = {
  pageid: number;
  title: string;
  imageinfo?: Array<{
    url: string;
    thumburl?: string;
    descriptionurl: string;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

interface CommonsResponse {
  query?: { pages?: Record<string, CommonsPage> };
}

const cleanHtml = (value?: string) =>
  value?.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// Wikimedia only serves standard thumbnail widths: 20/40/60/120/250/330/500/960/1280/1920/3840.
// Requesting anything else (e.g. 640) is rejected with HTTP 400 as of 2026.
const PREVIEW_WIDTH = 500;
const DISPLAY_WIDTH = 1800;

/** Commons sometimes appends campaign query params; strip them for stable URLs. */
function cleanCommonsUrl(url: string): string {
  return url.split('?')[0];
}

/** Derive a smaller rendition from a Commons thumb URL, e.g. 1800px -> 640px. */
function resizeCommonsThumb(url: string | undefined, width: number): string | undefined {
  if (!url) return undefined;
  const clean = cleanCommonsUrl(url);
  const resized = clean.replace(/\/(\d+)px-([^/]+)$/, `/${width}px-$2`);
  return resized === clean ? undefined : resized;
}

export const wikimediaProvider: ArtworkProvider = {
  name: 'Wikimedia Commons',
  async getRandomArtwork(signal) {
    const topic = topics[Math.floor(Math.random() * topics.length)];
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `${topic} filetype:bitmap`,
      gsrnamespace: '6',
      gsrlimit: '50',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: String(DISPLAY_WIDTH),
      format: 'json',
      origin: '*',
    });
    const data = await fetchJson<CommonsResponse>(
      `https://commons.wikimedia.org/w/api.php?${params}`,
      { signal },
    );
    const candidates = Object.values(data.query?.pages ?? {})
      .filter((page) => page.imageinfo?.[0]?.thumburl && page.imageinfo[0].url)
      .map((page) => {
        const info = page.imageinfo![0];
        const meta = info.extmetadata ?? {};
        return {
          page,
          info,
          title: cleanHtml(meta.ObjectName?.value) || page.title.replace(/^File:/, ''),
          creator: cleanHtml(meta.Artist?.value),
          date: cleanHtml(meta.DateTimeOriginal?.value) || cleanHtml(meta.DateTime?.value),
          description: cleanHtml(meta.ImageDescription?.value),
          license: cleanHtml(meta.LicenseShortName?.value),
        };
      })
      // Drop AI-generated files and the flagged uploader/series before choosing.
      .filter(
        (candidate) =>
          !isBlockedContent({
            title: candidate.title,
            creator: candidate.creator,
            description: candidate.description,
            sourceUrl: candidate.info.descriptionurl,
          }),
      );
    if (!candidates.length) throw new Error('No suitable Wikimedia images found');

    const { page, info, title, creator, date, description, license } =
      candidates[Math.floor(Math.random() * candidates.length)];

    // `info.url` is the original upload, often 4000px+ and tens of megabytes.
    // The pre-rendered 1800px thumb is plenty for this viewer and loads far faster.
    // When the original is smaller than 1800px, Commons returns the unscaled file.
    const displayUrl = cleanCommonsUrl(info.thumburl ?? info.url);
    const previewUrl = resizeCommonsThumb(info.thumburl, PREVIEW_WIDTH) ?? displayUrl;

    return {
      id: `commons-${page.pageid}`,
      imageUrl: displayUrl,
      thumbnailUrl: previewUrl,
      title,
      creator,
      date,
      description,
      source: 'Wikimedia Commons',
      sourceUrl: info.descriptionurl,
      license,
    };
  },
};
