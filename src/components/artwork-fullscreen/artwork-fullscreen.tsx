import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Artwork } from '../../types/artwork';
import type { LoadingDirection } from '../../types/loading-direction';
import ArtworkImage from '../artwork-image/artwork-image';
import ErrorNotice from '../error-notice/error-notice';
import styles from './artwork-fullscreen.module.css';

interface Props {
  artwork: Artwork;
  onNext: () => void;
  onClose: () => void;
  onImageError: (id: string) => void;
  onImageReady: (id: string) => void;
  disabled: boolean;
  buffering: boolean;
  loadingDirection: LoadingDirection | null;
  imageAttempt: number;
  error: string | null;
  onRetry: () => void;
}

export default function ArtworkFullscreen({
  artwork,
  onNext,
  onClose,
  onImageError,
  onImageReady,
  disabled,
  buffering,
  loadingDirection,
  imageAttempt,
  error,
  onRetry,
}: Props) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      className={styles.fullscreen}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen photo viewer"
    >
      <button
        className={styles.imageButton}
        onClick={onNext}
        disabled={disabled}
        aria-label="Show next photo"
      >
        <div className={styles.viewport}>
          <ArtworkImage
            key={`${artwork.id}-${imageAttempt}`}
            artwork={artwork}
            onError={onImageError}
            onReady={onImageReady}
          />

          {buffering && (
            <span className={styles.buffering} role="status">
              <span className={styles.bufferingRing} aria-hidden="true" />
              {loadingDirection === 'previous'
                ? 'Loading previous photo'
                : 'Finding the next shot'}
            </span>
          )}
        </div>
      </button>

      <button
        ref={closeButtonRef}
        className={styles.closeButton}
        onClick={() => onClose()}
        aria-label="Exit fullscreen"
        title="Exit fullscreen"
      >
        <X size={20} strokeWidth={1.7} />
      </button>

      {error && (
        <div className={styles.errorArea}>
          <ErrorNotice error={error} onRetry={onRetry} />
        </div>
      )}
    </div>
  );
}
