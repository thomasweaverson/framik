import styles from './gallery-skeleton.module.css';

export default function GallerySkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div className={styles.skeletonViewport}>
        <span className={styles.skeletonShimmer} aria-hidden="true" />
        <span className={styles.skeletonRing} aria-hidden="true" />
        <span className={styles.skeletonLabel}>Assembling the collection</span>
      </div>
      <div className={styles.skeletonCaption} aria-hidden="true">
        <span className={`${styles.skeletonLine} ${styles.skeletonEyebrow}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonMeta}`} />
      </div>
    </div>
  );
}
