export type ArtworkSource = 'Wikimedia Commons' | 'The Met' | 'Openverse';

export interface Artwork {
  id: string;
  imageUrl: string;
  thumbnailUrl?: string;
  title: string;
  creator?: string;
  date?: string;
  description?: string;
  medium?: string;
  source: ArtworkSource;
  sourceUrl: string;
  license?: string;
  creditLine?: string;
}

export interface ArtworkProvider {
  readonly name: ArtworkSource;
  getRandomArtwork(signal?: AbortSignal): Promise<Artwork>;
}