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

export default function ArtworkDetails({ artwork, dimensions }: Props) {
  const [measured, setMeasured] = useState<{
    url: string;
    bytes: number | null;
  } | null>(null);

  const cachedBytes =
    measured?.url === artwork.imageUrl
      ? measured.bytes
      : getCachedImageFileSize(artwork.imageUrl);

  useEffect(() => {
    const url = artwork.imageUrl;
    if (getCachedImageFileSize(url) !== undefined) return;

    let active = true;
    void getImageFileSize(url).then((bytes) => {
      if (active) setMeasured({ url, bytes });
    });
    return () => {
      active = false;
    };
  }, [artwork.imageUrl]);

  const rawBytes =
    cachedBytes === undefined ? undefined : (cachedBytes ?? artwork.fileSizeBytes ?? null);
  const sizeBytes =
    rawBytes === undefined
      ? undefined
      : rawBytes !== null && Number.isFinite(rawBytes) && rawBytes > 0
        ? rawBytes
        : null;
  const sizeText =
    sizeBytes === undefined
      ? 'Measuring…'
      : sizeBytes === null
        ? 'Unavailable'
        : formatFileSize(sizeBytes);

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
