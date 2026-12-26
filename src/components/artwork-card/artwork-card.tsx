import { useState } from 'react';
import type { Artwork } from '../../types/artwork';
import { useArtworkSave } from '../../hooks/use-artwork-save';
import { getCachedImageDimensions } from '../../services/image-info';
import type { ImageDimensions } from '../../services/image-info';
import ArtworkCaption from '../artwork-caption/artwork-caption';
import ArtworkStage from '../artwork-stage/artwork-stage';
import styles from './artwork-card.module.css';

interface Props {
  artwork: Artwork;
  onNext: () => void;
  onImageError: (id: string) => void;
  onImageReady: (id: string) => void;
  disabled: boolean;
  buffering: boolean;
  queueCount: number;
  imageAttempt: number;
}

export default function ArtworkCard({
  artwork,
  onNext,
  onImageError,
  onImageReady,
  disabled,
  buffering,
  queueCount,
  imageAttempt
}: Props) {
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{
    url: string;
    value: ImageDimensions;
  } | null>(null);
  const { saveStatus, save } = useArtworkSave(artwork);
  const showDetails = detailsId === artwork.id;
  const dimensions =
    imageDimensions?.url === artwork.imageUrl
      ? imageDimensions.value
      : getCachedImageDimensions(artwork.imageUrl);

  return (
    <main className={styles.main} aria-busy={buffering}>
      <ArtworkStage
        artwork={artwork}
        onNext={onNext}
        onImageError={onImageError}
        onImageReady={onImageReady}
        onImageDimensions={(value) =>
          setImageDimensions({ url: artwork.imageUrl, value })
        }
        disabled={disabled}
        buffering={buffering}
        imageAttempt={imageAttempt}
      />
      <ArtworkCaption
        key={artwork.id}
        artwork={artwork}
        saveStatus={saveStatus}
        showDetails={showDetails}
        queueCount={queueCount}
        dimensions={dimensions}
        onSave={save}
        onToggleDetails={() => setDetailsId(showDetails ? null : artwork.id)}
      />
    </main>
  );
}
