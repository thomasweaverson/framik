import { useState } from 'react';
import type { Artwork } from '../../types/artwork';
import { useArtworkSave } from '../../hooks/use-artwork-save';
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
}

export default function ArtworkCard({
  artwork,
  onNext,
  onImageError,
  onImageReady,
  disabled,
  buffering,
  queueCount
}: Props) {
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const { saveStatus, save } = useArtworkSave(artwork);
  const showDetails = detailsId === artwork.id;

  return (
    <main className={styles.main} aria-busy={buffering}>
      <ArtworkStage
        artwork={artwork}
        onNext={onNext}
        onImageError={onImageError}
        onImageReady={onImageReady}
        disabled={disabled}
        buffering={buffering}
      />
      <ArtworkCaption
        key={artwork.id}
        artwork={artwork}
        saveStatus={saveStatus}
        showDetails={showDetails}
        queueCount={queueCount}
        onSave={save}
        onToggleDetails={() => setDetailsId(showDetails ? null : artwork.id)}
      />
    </main>
  );
}
