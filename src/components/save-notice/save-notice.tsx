import type { SaveStatus } from '../../types/save-status';
import styles from './save-notice.module.css';

type VisibleStatus = 'saved' | 'fallback' | 'error';

const SAVE_NOTICE: Record<VisibleStatus, string> = {
  saved: 'Изображение сохранено',
  fallback: 'Страница изображения открыта в новой вкладке',
  error: 'Не удалось сохранить изображение',
};

interface Props {
  status: SaveStatus;
}

export default function SaveNotice({ status }: Props) {
  if (status !== 'saved' && status !== 'fallback' && status !== 'error') {
    return null;
  }

  return (
    <p className={styles.saveNotice} data-state={status} role="status">
      <span className={styles.saveDot} aria-hidden="true" />
      {SAVE_NOTICE[status]}
    </p>
  );
}
