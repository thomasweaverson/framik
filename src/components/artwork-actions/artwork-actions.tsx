import { Check, Download, ExternalLink, Info, LoaderCircle, Maximize2 } from 'lucide-react';
import type { SaveStatus } from '../../types/save-status';
import styles from './artwork-actions.module.css';

interface Props {
  saveStatus: SaveStatus;
  sourceUrl: string;
  showDetails: boolean;
  onSave: () => void;
  onFullscreen: () => void;
  onToggleDetails: () => void;
}

export default function ArtworkActions({
  saveStatus,
  sourceUrl,
  showDetails,
  onSave,
  onFullscreen,
  onToggleDetails,
}: Props) {
  return (
    <div className={styles.actions}>
      <button
        className={`${styles.iconButton} ${styles.saveButton}`}
        onClick={onSave}
        disabled={saveStatus === 'saving'}
        data-state={saveStatus}
        aria-label="Save image"
        title="Save image"
      >
        {saveStatus === 'saving' ? (
          <LoaderCircle className={styles.spinner} size={18} strokeWidth={1.7} />
        ) : saveStatus === 'saved' ? (
          <Check size={18} strokeWidth={1.9} />
        ) : (
          <Download size={18} strokeWidth={1.7} />
        )}
      </button>
      <button
        className={styles.iconButton}
        onClick={onFullscreen}
        aria-label="View fullscreen"
        title="View fullscreen"
      >
        <Maximize2 size={18} strokeWidth={1.7} />
      </button>
      <button
        className={styles.iconButton}
        onClick={onToggleDetails}
        aria-label="Image information"
        aria-expanded={showDetails}
      >
        <Info size={19} strokeWidth={1.7} />
      </button>
      <a
        className={styles.iconButton}
        href={sourceUrl}
        target="_blank"
        rel="noreferrer"
        aria-label="Open source"
        onClick={(event) => event.stopPropagation()}
      >
        <ExternalLink size={18} strokeWidth={1.7} />
      </a>
    </div>
  );
}
