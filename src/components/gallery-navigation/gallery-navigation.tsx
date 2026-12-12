
import styles from './gallery-navigation.module.css';

interface Props {
  queueCount: number;
}

export default function BufferCount({
  queueCount,
}: Props) {
  return (
    <div className={styles.navigation}>
      <span className={styles.queue} data-active={queueCount > 0}>
        <span className={styles.queueDot} aria-hidden="true" />В буфере: {queueCount}
      </span>
    </div>
  );
}
