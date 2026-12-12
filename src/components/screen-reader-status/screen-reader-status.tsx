import styles from './screen-reader-status.module.css';

interface Props {
  buffering: boolean;
  initializing: boolean;
}

export default function ScreenReaderStatus({ buffering, initializing }: Props) {
  const message = buffering
    ? 'Загружаем следующее изображение'
    : initializing
      ? 'Загружаем галерею'
      : '';

  return (
    <p className={styles.srOnly} role="status" aria-live="polite">
      {message}
    </p>
  );
}
