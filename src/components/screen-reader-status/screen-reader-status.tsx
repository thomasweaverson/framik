import styles from './screen-reader-status.module.css';

interface Props {
  buffering: boolean;
  initializing: boolean;
}

export default function ScreenReaderStatus({ buffering, initializing }: Props) {
  const message = buffering
    ? 'Loading the next image'
    : initializing
      ? 'Loading the gallery'
      : '';

  return (
    <p className={styles.srOnly} role="status" aria-live="polite">
      {message}
    </p>
  );
}
