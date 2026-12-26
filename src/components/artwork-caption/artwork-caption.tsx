import type { Artwork } from "../../types/artwork";
import type { SaveStatus } from "../../types/save-status";
import type { ImageDimensions } from "../../services/image-info";
import ArtworkActions from "../artwork-actions/artwork-actions";
import ArtworkDetails from "../artwork-details/artwork-details";
import GalleryNavigation from "../gallery-navigation/gallery-navigation";
import SaveNotice from "../save-notice/save-notice";
import styles from "./artwork-caption.module.css";

interface Props {
  artwork: Artwork;
  saveStatus: SaveStatus;
  showDetails: boolean;
  queueCount: number;
  dimensions: ImageDimensions | null;
  canGoBack: boolean;
  onPrevious: () => void;
  backDisabled: boolean;
  onSave: () => void;
  onFullscreen: () => void;
  onToggleDetails: () => void;
}

export default function ArtworkCaption({
  artwork,
  saveStatus,
  showDetails,
  queueCount,
  dimensions,
  canGoBack,
  onPrevious,
  backDisabled,
  onSave,
  onFullscreen,
  onToggleDetails,
}: Props) {
  const creatorLine =
    [artwork.creator, artwork.date].filter(Boolean).join(" · ") ||
    "Creator and date not specified";

  return (
    <section className={styles.caption}>
      <div className={styles.metadata}>
        <GalleryNavigation
          queueCount={queueCount}
          canGoBack={canGoBack}
          disabled={backDisabled}
          onPrevious={onPrevious}
        />
        <ArtworkActions
          saveStatus={saveStatus}
          sourceUrl={artwork.sourceUrl}
          showDetails={showDetails}
          onSave={onSave}
          onFullscreen={onFullscreen}
          onToggleDetails={onToggleDetails}
        />
      </div>
      <div className={styles.info}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>{artwork.source}</p>
          <h1 className={styles.title}>{artwork.title}</h1>
          <p className={styles.creator}>{creatorLine}</p>
        </div>
      </div>
      <SaveNotice status={saveStatus} />
      {showDetails && (
        <ArtworkDetails artwork={artwork} dimensions={dimensions} />
      )}
    </section>
  );
}
