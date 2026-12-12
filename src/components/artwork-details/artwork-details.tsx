import type { Artwork } from '../../types/artwork';
import styles from './artwork-details.module.css';

interface Props {
  artwork: Artwork;
}

export default function ArtworkDetails({ artwork }: Props) {
  return (
    <div className={styles.details}>
      {artwork.description && <p>{artwork.description}</p>}
      {artwork.medium && <p><span>Материал:</span> {artwork.medium}</p>}
      {artwork.license && <p><span>Лицензия:</span> {artwork.license}</p>}
      {artwork.creditLine && <p><span>Кредит:</span> {artwork.creditLine}</p>}
    </div>
  );
}
