import AppFooter from "./components/app-footer/app-footer";
import AppHeader from "./components/app-header/app-header";
import ArtworkCard from "./components/artwork-card/artwork-card";
import ArtworkFullscreen from "./components/artwork-fullscreen/artwork-fullscreen";
import ErrorNotice from "./components/error-notice/error-notice";
import GalleryIntro from "./components/gallery-intro/gallery-intro";
import GallerySkeleton from "./components/gallery-skeleton/gallery-skeleton";
import ScreenReaderStatus from "./components/screen-reader-status/screen-reader-status";
import { useFullscreenViewer } from "./hooks/use-fullscreen-viewer";
import { useGallery } from "./hooks/use-gallery";
import { useOnlineStatus } from "./hooks/use-online-status";
import styles from "./app.module.css";

export default function App() {
  const {
    current,
    initializing,
    buffering,
    error,
    queueCount,
    canGoBack,
    loadingDirection,
    imageAttempt,
    next,
    previous,
    retry,
    handleImageError,
    handleImageReady,
  } = useGallery();
  const isOnline = useOnlineStatus();
  const {
    active: isFullscreen,
    open: openFullscreen,
    close: closeFullscreen,
  } = useFullscreenViewer();
  const artworkNumber = current ? (current.id.split("-").pop() ?? "—") : null;

  return (
    <div className={styles.app}>
      <AppHeader isOnline={isOnline} />

      <div className={styles.content}>
        {isFullscreen && current ? (
          <ArtworkFullscreen
            artwork={current}
            onNext={next}
            onClose={() => closeFullscreen()}
            onImageError={handleImageError}
            onImageReady={handleImageReady}
            disabled={buffering}
            buffering={buffering}
            loadingDirection={loadingDirection}
            imageAttempt={imageAttempt}
            error={error}
            onRetry={retry}
          />
        ) : (
          <>
            <GalleryIntro number={artworkNumber} />

            {current ? (
              <ArtworkCard
                artwork={current}
                onNext={next}
                onPrevious={previous}
                onFullscreen={openFullscreen}
                onImageError={handleImageError}
                onImageReady={handleImageReady}
                disabled={buffering}
                buffering={buffering}
                queueCount={queueCount}
                canGoBack={canGoBack}
                loadingDirection={loadingDirection}
                imageAttempt={imageAttempt}
              />
            ) : (
              initializing && <GallerySkeleton />
            )}

            {error && <ErrorNotice error={error} onRetry={retry} />}
          </>
        )}

        <ScreenReaderStatus
          buffering={buffering}
          initializing={initializing}
          loadingDirection={loadingDirection}
        />
      </div>

      <AppFooter />
    </div>
  );
}
