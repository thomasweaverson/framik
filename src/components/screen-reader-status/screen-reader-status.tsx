import type { LoadingDirection } from '../../types/loading-direction';
import styles from './screen-reader-status.module.css';

interface Props {
  buffering: boolean;
  initializing: boolean;
  loadingDirection: LoadingDirection | null;
}

export default function ScreenReaderStatus({
  buffering,
  initializing,
  loadingDirection,
}: Props) {
  const message = buffering
    ? loadingDirection === 'previous'
      ? 'Loading the previous image'
      : 'Loading the next image'
    : initializing
      ? 'Loading the gallery'
      : '';

  return (
    <p className={styles.srOnly} role="status" aria-live="polite">
      {message}
    </p>
  );
}
