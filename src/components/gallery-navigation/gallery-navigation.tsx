import { ChevronRight, LoaderCircle } from 'lucide-react';
import styles from './gallery-navigation.module.css';

interface Props {
  hasCurrent: boolean;
  buffering: boolean;
  queueCount: number;
  onNext: () => void;
}

export default function GalleryNavigation({
  hasCurrent,
  buffering,
  queueCount,
  onNext,
}: Props) {
  return (
    <div className={styles.navigation}>
      <button
        className={styles.nextButton}
        onClick={onNext}
        disabled={!hasCurrent || buffering}
      >
        {buffering ? (
          <LoaderCircle className={styles.spinner} size={15} />
        ) : (
          <ChevronRight size={17} />
        )}
        <span>{buffering ? 'Подбираем кадр' : 'Следующее изображение'}</span>
      </button>
      <span className={styles.queue} data-active={queueCount > 0}>
        <span className={styles.queueDot} aria-hidden="true" />В буфере: {queueCount}
      </span>
    </div>
  );
}
