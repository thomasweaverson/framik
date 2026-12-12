import type { Artwork } from '../types/artwork';

export interface ContentMetadata {
  title?: string;
  creator?: string;
  description?: string;
  medium?: string;
  creditLine?: string;
  sourceUrl?: string;
  tags?: string[];
}

const AI_IMAGE_PATTERNS: RegExp[] = [
  /\bai[\s_-]?generated\b/i,
  /\bai[\s_-]?(?:image|images|art|artwork|illustration|photo|picture|portrait|rendering|mockup)\b/i,
  /\b(?:generated|created|made)\s+(?:by|with|using|via)\s+(?:ai|artificial intelligence|midjourney|dall[\s._·-]e|stable diffusion|chatgpt|gemini|bing image creator|nano banana)\b/i,
  /\bgenerative\s+(?:ai|art|artwork)\b/i,
  /\bstable\s+diffusion\b/i,
  /\bmidjourney\b/i,
  // Require a separator so French place names like "Petit-Dalle" are not caught.
  /\bdall[\s._·-]e\b/i,
  /\bDALLE\b/,
  /\bbing\s+image\s+creator\b/i,
  /\bchatgpt\b/i,
  /\bnano\s+banana\b/i,
  /\bgemini\s+ai\b/i,
  /\bai\s+gemini\b/i,
  /\bgoogle\s+imagen\b/i,
  /\bleonardo\s+ai\b/i,
  /\bflux\s+(?:ai|model|image)\b/i,
  /\btext[\s_-]?to[\s_-]?image\b/i,
  /\bsynthetic\s+(?:image|media|photograph)\b/i,
  /\bprompt\s*:/i,
];

const BLOCKED_SUBJECT_PATTERNS: RegExp[] = [
  /\btexas\s+foot\b/i,
  /\balicia\s+(?:m\.?\s*)?dwyer\b/i,
  /\bsexy\s+lexi\b/i,
  /\bwrinkledgal\b/i,
  /\bfoot\s+fetish\b/i,
  /\blisa\s+(?:of|from)\s+texas\b/i,
  /\bsloan\s*721\b/i,
  /\bmostafa\s*meraji\b/i,
  /\bmostafa\s*meraji\b/i,
  /\bsam\s*droege\b/i,
];

const BLOCKED_PATTERNS: RegExp[] = [...AI_IMAGE_PATTERNS, ...BLOCKED_SUBJECT_PATTERNS];

/** Normalize underscores/pluses from file names and URLs before matching. */
function toHaystack(metadata: ContentMetadata): string {
  return [
    metadata.title,
    metadata.creator,
    metadata.description,
    metadata.medium,
    metadata.creditLine,
    metadata.sourceUrl,
    ...(metadata.tags ?? []),
  ]
    .filter((part): part is string => Boolean(part))
    .join(' \n ')
    .replace(/[_+]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function isBlockedContent(metadata: ContentMetadata): boolean {
  const text = toHaystack(metadata);
  return BLOCKED_PATTERNS.some((pattern) => pattern.test(text));
}

export function isArtworkAllowed(artwork: Artwork): boolean {
  return !isBlockedContent({
    title: artwork.title,
    creator: artwork.creator,
    description: artwork.description,
    medium: artwork.medium,
    creditLine: artwork.creditLine,
    sourceUrl: artwork.sourceUrl,
  });
}
