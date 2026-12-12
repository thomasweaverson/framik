import { Aperture } from 'lucide-react';
import styles from './app-header.module.css';

interface Props {
  isOnline: boolean;
}

export default function AppHeader({ isOnline }: Props) {
  return (
    <header className={styles.header}>
      <a className={styles.brand} href="/" aria-label="framik — главная">
        <Aperture size={21} strokeWidth={1.6} />
        <span>framik</span>
      </a>
      <div className={styles.headerMeta}>
        <span className={styles.statusDot} data-online={isOnline} />
        <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
      </div>
    </header>
  );
}
