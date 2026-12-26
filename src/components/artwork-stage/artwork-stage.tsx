import { useState } from "react";
import type { Artwork } from "../../types/artwork";
import type { LoadingDirection } from "../../types/loading-direction";
import type { ImageDimensions } from "../../services/image-info";
import ArtworkImage from "../artwork-image/artwork-image";
import styles from "./artwork-stage.module.css";

interface Props {
  artwork: Artwork;
  onNext: () => void;
  onImageError: (id: string) => void;
  onImageReady: (id: string) => void;
  onImageDimensions: (dimensions: ImageDimensions) => void;
  disabled: boolean;
  buffering: boolean;
  loadingDirection: LoadingDirection | null;
  imageAttempt: number;
}

export default function ArtworkStage({
  artwork,
  onNext,
  onImageError,
  onImageReady,
  onImageDimensions,
  disabled,
  buffering,
  loadingDirection,
  imageAttempt,
}: Props) {
  const [tapCount, setTapCount] = useState(0);

  return (
    <button
      className={styles.imageButton}
      onClick={() => {
        onNext();
        setTapCount((prev) => prev + 1);
      }}
      disabled={disabled}
      aria-label="Show next photo"
    >
      <div className={styles.imageViewport}>
        <ArtworkImage
          key={`${artwork.id}-${imageAttempt}`}
          artwork={artwork}
          onError={onImageError}
          onReady={onImageReady}
          onDimensions={onImageDimensions}
        />
        <span
          className={`${styles.tapHint} ${
            tapCount >= 3 ? styles.tapHintHidden : ""
          }`}
          aria-hidden="true"
        >
          TAP TO DISCOVER
        </span>

        {buffering && (
          <span className={styles.buffering} role="status">
            <span className={styles.bufferingRing} aria-hidden="true" />
            {loadingDirection === "previous"
              ? "Loading previous photo"
              : "Finding the next shot"}
          </span>
        )}
      </div>
    </button>
  );
}
