import { ArrowLeft } from 'lucide-react';
import styles from './gallery-navigation.module.css';

interface Props {
  queueCount: number;
  canGoBack: boolean;
  disabled: boolean;
  onPrevious: () => void;
}

export default function GalleryNavigation({
  queueCount,
  canGoBack,
  disabled,
  onPrevious,
}: Props) {
  return (
    <div className={styles.navigation}>
      <button
        className={styles.iconButton}
        onClick={onPrevious}
        disabled={!canGoBack || disabled}
        aria-label="Show previous photo"
        title="Previous photo"
      >
        <ArrowLeft size={18} strokeWidth={1.7} />
      </button>
      <span className={styles.queue} data-active={queueCount > 0}>
        <span className={styles.queueDot} aria-hidden="true" />Buffered: {queueCount}
      </span>
    </div>
  );
}
