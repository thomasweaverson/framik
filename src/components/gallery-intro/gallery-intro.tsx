import styles from './gallery-intro.module.css';

interface Props {
  number: string | null;
}

export default function GalleryIntro({ number }: Props) {
  return (
    <div className={styles.intro}>
      <p className={styles.label}>THE WORLD, THROUGH A LENS</p>
      <span>№ {number ?? '—'}</span>
    </div>
  );
}
