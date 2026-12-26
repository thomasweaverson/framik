import { useState } from 'react';
import type { Artwork } from '../../types/artwork';
import {
  rememberImageDimensions,
  rememberResourceTimingSize,
} from '../../services/image-info';
import type { ImageDimensions } from '../../services/image-info';
import styles from './artwork-image.module.css';

interface Props {
  artwork: Artwork;
  onError: (id: string) => void;
  onReady: (id: string) => void;
  onDimensions?: (dimensions: ImageDimensions) => void;
}

export default function ArtworkImage({ artwork, onError, onReady, onDimensions }: Props) {
  const [previewReady, setPreviewReady] = useState(false);
  const [imageReady, setImageReady] = useState(false);

  return (
    <div className={`${styles.media} ${imageReady ? styles.mediaReady : ''}`}>
      {artwork.thumbnailUrl && (
        <img
          className={styles.preview}
          src={artwork.thumbnailUrl}
          alt=""
          aria-hidden="true"
          decoding="async"
          draggable={false}
          onLoad={() => setPreviewReady(true)}
        />
      )}

      {!previewReady && !imageReady && (
        <div className={styles.skeleton} aria-hidden="true">
          <span className={styles.skeletonGlow} />
        </div>
      )}

      <img
        className={styles.image}
        src={artwork.imageUrl}
        alt={artwork.title}
        decoding="async"
        fetchPriority="high"
        draggable={false}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          rememberResourceTimingSize(artwork.imageUrl);
          if (naturalWidth > 0 && naturalHeight > 0) {
            const dimensions = { width: naturalWidth, height: naturalHeight };
            rememberImageDimensions(artwork.imageUrl, dimensions);
            onDimensions?.(dimensions);
          }
          setImageReady(true);
          onReady(artwork.id);
        }}
        onError={() => onError(artwork.id)}
      />

      {!imageReady && <span className={styles.loadingRing} aria-hidden="true" />}
      {!imageReady && <span className={styles.progress} aria-hidden="true" />}
    </div>
  );
}
