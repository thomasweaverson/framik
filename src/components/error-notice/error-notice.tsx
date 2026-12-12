import { RefreshCw } from 'lucide-react';
import styles from './error-notice.module.css';

interface Props {
  error: string;
  onRetry: () => void;
}

export default function ErrorNotice({ error, onRetry }: Props) {
  return (
    <div className={styles.notice} role="status">
      <span>{error}</span>
      <button onClick={onRetry}>
        <RefreshCw size={14} /> Повторить
      </button>
    </div>
  );
}
