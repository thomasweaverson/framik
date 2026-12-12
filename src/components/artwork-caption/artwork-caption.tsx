import type { Artwork } from '../../types/artwork';
import type { SaveStatus } from '../../types/save-status';
import ArtworkActions from '../artwork-actions/artwork-actions';
import ArtworkDetails from '../artwork-details/artwork-details';
import SaveNotice from '../save-notice/save-notice';
import styles from './artwork-caption.module.css';

interface Props {
  artwork: Artwork;
  saveStatus: SaveStatus;
  showDetails: boolean;
  onSave: () => void;
  onToggleDetails: () => void;
}

export default function ArtworkCaption({
  artwork,
  saveStatus,
  showDetails,
  onSave,
  onToggleDetails,
}: Props) {
  const creatorLine =
    [artwork.creator, artwork.date].filter(Boolean).join(' · ') ||
    'Автор и дата не указаны';

  return (
    <section className={styles.caption}>
      <div className={styles.metadata}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>{artwork.source}</p>
          <h1 className={styles.title}>{artwork.title}</h1>
          <p className={styles.creator}>{creatorLine}</p>
        </div>
        <ArtworkActions
          saveStatus={saveStatus}
          sourceUrl={artwork.sourceUrl}
          showDetails={showDetails}
          onSave={onSave}
          onToggleDetails={onToggleDetails}
        />
      </div>
      <SaveNotice status={saveStatus} />
      {showDetails && <ArtworkDetails artwork={artwork} />}
    </section>
  );
}
