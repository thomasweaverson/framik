import { useState } from 'react';
import type { Artwork } from '../../types/artwork';
import type { LoadingDirection } from '../../types/loading-direction';
import { useArtworkSave } from '../../hooks/use-artwork-save';
import { getCachedImageDimensions } from '../../services/image-info';
import type { ImageDimensions } from '../../services/image-info';
import ArtworkCaption from '../artwork-caption/artwork-caption';
import ArtworkStage from '../artwork-stage/artwork-stage';
import styles from './artwork-card.module.css';

interface Props {
  artwork: Artwork;
  onNext: () => void;
  onPrevious: () => void;
  onFullscreen: () => void;
  onImageError: (id: string) => void;
  onImageReady: (id: string) => void;
  disabled: boolean;
  buffering: boolean;
  queueCount: number;
  canGoBack: boolean;
  loadingDirection: LoadingDirection | null;
  imageAttempt: number;
}

export default function ArtworkCard({
  artwork,
  onNext,
  onPrevious,
  onFullscreen,
  onImageError,
  onImageReady,
  disabled,
  buffering,
  queueCount,
  canGoBack,
  loadingDirection,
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
        loadingDirection={loadingDirection}
        imageAttempt={imageAttempt}
      />
      <ArtworkCaption
        key={artwork.id}
        artwork={artwork}
        saveStatus={saveStatus}
        showDetails={showDetails}
        queueCount={queueCount}
        dimensions={dimensions}
        canGoBack={canGoBack}
        onPrevious={onPrevious}
        backDisabled={buffering || loadingDirection !== null}
        onSave={save}
        onFullscreen={onFullscreen}
        onToggleDetails={() => setDetailsId(showDetails ? null : artwork.id)}
      />
    </main>
  );
}
