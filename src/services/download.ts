import type { Artwork } from '../types/artwork';

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/pjpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

function extensionFor(blob: Blob, url: string): string {
  const mime = blob.type.split(';')[0]?.trim().toLowerCase();
  if (mime && EXTENSION_BY_TYPE[mime]) return EXTENSION_BY_TYPE[mime];

  const match = new URL(url, window.location.href).pathname.match(/\.([a-z0-9]{2,5})$/i);
  return match ? match[1].toLowerCase() : 'jpg';
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function fileNameFor(artwork: Artwork, blob: Blob): string {
  const slug = slugify(artwork.title) || artwork.id.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  return `framik-${slug}.${extensionFor(blob, artwork.imageUrl)}`;
}

/**
 * Save the shown photograph to disk. Cross-origin files are fetched as a blob
 * (with a cache-busting parameter so the image-cache service worker cannot hand
 * back an opaque response) and downloaded through a temporary object URL.
 */
export async function downloadArtwork(artwork: Artwork): Promise<void> {
  const { imageUrl } = artwork;
  const url = new URL(imageUrl, window.location.href);
  url.searchParams.set('framik-save', Date.now().toString(36));

  const response = await fetch(url.toString(), {
    mode: 'cors',
    credentials: 'omit',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Download failed with status ${response.status}`);

  const blob = await response.blob();
  if (!blob.size) throw new Error('Downloaded file is empty');

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileNameFor(artwork, blob);
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  }
}
