import { useEffect, useState } from 'react';
import type { Artwork } from '../../types/artwork';
import {
  formatDimensions,
  formatFileSize,
  getCachedImageFileSize,
  getImageFileSize,
} from '../../services/image-info';
import type { ImageDimensions } from '../../services/image-info';
import styles from './artwork-details.module.css';

interface Props {
  artwork: Artwork;
  dimensions: ImageDimensions | null;
}

const isPositiveByteCount = (value: number | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

export default function ArtworkDetails({ artwork, dimensions }: Props) {
  const [measured, setMeasured] = useState<{
    url: string;
    bytes: number | null;
  } | null>(null);

  const providedBytes = isPositiveByteCount(artwork.fileSizeBytes)
    ? artwork.fileSizeBytes
    : null;
  const cachedBytes = getCachedImageFileSize(artwork.imageUrl);
  const measuredBytes =
    measured?.url === artwork.imageUrl ? measured.bytes : undefined;

  useEffect(() => {
    const url = artwork.imageUrl;
    if (isPositiveByteCount(artwork.fileSizeBytes)) return;
    if (getCachedImageFileSize(url) !== undefined) return;

    let active = true;
    void getImageFileSize(url).then((bytes) => {
      if (active) setMeasured({ url, bytes });
    });
    return () => {
      active = false;
    };
  }, [artwork.imageUrl, artwork.fileSizeBytes]);

  const resolvedBytes =
    providedBytes !== null
      ? providedBytes
      : cachedBytes !== undefined
        ? cachedBytes
        : measuredBytes;
  const sizeText =
    resolvedBytes === undefined
      ? 'Measuring…'
      : resolvedBytes === null
        ? 'Unavailable'
        : formatFileSize(resolvedBytes);

  return (
    <div className={styles.details}>
      <p>
        <span>Dimensions:</span>{' '}
        {dimensions ? formatDimensions(dimensions) : 'Unavailable'}
      </p>
      <p>
        <span>Size:</span> {sizeText}
      </p>
      {artwork.description && <p>{artwork.description}</p>}
      {artwork.medium && <p><span>Medium:</span> {artwork.medium}</p>}
      {artwork.license && <p><span>License:</span> {artwork.license}</p>}
      {artwork.creditLine && <p><span>Credit:</span> {artwork.creditLine}</p>}
    </div>
  );
}
