import { useCallback, useEffect, useRef, useState } from 'react';
import type { Artwork } from '../types/artwork';
import type { LoadingDirection } from '../types/loading-direction';
import {
  clearRecentImages,
  isRecentImageReady,
  loadRecentImage,
  retainRecentImages,
} from '../services/recent-image-cache';
import { getRandomArtwork, preloadFullArtwork, preloadPreview } from '../services/artwork-service';

/** Number of ready-to-show candidates kept ahead of the current photo. */
const BUFFER_SIZE = 6;
/** Full-size images kept behind the current photo for instant Back navigation. */
const RETAINED_BEHIND = 6;
/** Candidates verified in parallel. Keeps the buffer warm without flooding APIs. */
const MAX_CONCURRENT_FILLS = 2;
const MAX_ATTEMPTS = 5;
const FOREGROUND_ATTEMPTS = 3;
const FOREGROUND_DEADLINE_MS = 12000;
const MAX_IMAGE_FAILURES = 4;
const RETRY_BACKOFF_MS = 2800;
const FULL_PREFETCH_DELAY_MS = 1400;

type RetryAction = 'next' | 'previous' | 'reload';

interface TimelineEntry {
  artwork: Artwork;
  visited: boolean;
}

export interface GalleryState {
  current: Artwork | null;
  initializing: boolean;
  buffering: boolean;
  error: string | null;
  queueCount: number;
  canGoBack: boolean;
  loadingDirection: LoadingDirection | null;
  imageAttempt: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function useGallery() {
  const [state, setState] = useState<GalleryState>({
    current: null,
    initializing: true,
    buffering: false,
    error: null,
    queueCount: 0,
    canGoBack: false,
    loadingDirection: null,
    imageAttempt: 0,
  });

  const stateRef = useRef(state);
  const timelineRef = useRef<TimelineEntry[]>([]);
  const cursorRef = useRef(-1);
  const workersRef = useRef(0);
  const mountedRef = useRef(false);
  const generationRef = useRef(0);
  const advancingRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const prefetchedUrlRef = useRef<string | null>(null);
  const pendingReplacementRef = useRef(false);
  const imageFailuresRef = useRef(0);
  const lastActionRef = useRef<RetryAction>('next');
  const ensureBufferRef = useRef<() => void>(() => {});

  const commit = useCallback((patch: Partial<GalleryState>) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const aheadCount = useCallback(() => {
    return Math.max(0, timelineRef.current.length - cursorRef.current - 1);
  }, []);

  const updateRetainedBehind = useCallback(() => {
    const timeline = timelineRef.current;
    const cursor = cursorRef.current;
    const urls: string[] = [];
    const earliest = Math.max(0, cursor - RETAINED_BEHIND);
    for (let index = cursor - 1; index >= earliest; index -= 1) {
      const entry = timeline[index];
      if (entry) urls.push(entry.artwork.imageUrl);
    }
    retainRecentImages(urls);
  }, []);

  // Warm the next full-size image shortly after the current image settles, so
  // stepping forward is instant without competing with the initial paint.
  const schedulePrefetch = useCallback(() => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
    }
    prefetchTimerRef.current = window.setTimeout(() => {
      prefetchTimerRef.current = null;
      if (!mountedRef.current || !navigator.onLine) return;
      if (document.visibilityState === 'hidden') return;
      const upcoming = timelineRef.current[cursorRef.current + 1]?.artwork;
      if (!upcoming || upcoming.imageUrl === prefetchedUrlRef.current) return;
      prefetchedUrlRef.current = upcoming.imageUrl;
      void preloadFullArtwork(upcoming).catch(() => {
        prefetchedUrlRef.current = null;
      });
    }, FULL_PREFETCH_DELAY_MS);
  }, []);

  const showAt = useCallback(
    (index: number) => {
      const entry = timelineRef.current[index];
      if (!entry) return;
      cursorRef.current = index;
      pendingReplacementRef.current = false;
      commit({
        current: entry.artwork,
        initializing: false,
        buffering: false,
        error: null,
        loadingDirection: null,
        queueCount: Math.min(BUFFER_SIZE, Math.max(0, timelineRef.current.length - index - 1)),
        canGoBack: index > 0,
      });
      updateRetainedBehind();
      ensureBufferRef.current();
      schedulePrefetch();
    },
    [commit, schedulePrefetch, updateRetainedBehind],
  );

  const ensureBuffer = useCallback(() => {
    if (!mountedRef.current) return;
    const generation = generationRef.current;

    while (
      workersRef.current < MAX_CONCURRENT_FILLS &&
      aheadCount() + workersRef.current < BUFFER_SIZE
    ) {
      workersRef.current += 1;

      void (async () => {
        let completed = false;
        try {
          for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
            if (!mountedRef.current || generation !== generationRef.current) return;
            if (aheadCount() >= BUFFER_SIZE) return;

            try {
              const artwork = await getRandomArtwork();
              if (!mountedRef.current || generation !== generationRef.current) return;
              // Cheap preview probe: rejects broken records before they reach the UI.
              await preloadPreview(artwork);
              if (!mountedRef.current || generation !== generationRef.current) return;
              // The cursor may have moved while the candidate was verified.
              if (aheadCount() >= BUFFER_SIZE) return;
              if (timelineRef.current.some((entry) => entry.artwork.id === artwork.id)) return;

              timelineRef.current.push({ artwork, visited: false });
              completed = true;

              // If the visible image broke — or the first screen never found a
              // healthy source — a recovered background candidate takes over.
              if (pendingReplacementRef.current || stateRef.current.current === null) {
                pendingReplacementRef.current = false;
                showAt(timelineRef.current.length - 1);
              } else {
                commit({ queueCount: Math.min(BUFFER_SIZE, aheadCount()) });
              }

              schedulePrefetch();
              return;
            } catch {
              // Skip the broken candidate and immediately look for another one.
            }
          }
        } finally {
          workersRef.current = Math.max(0, workersRef.current - 1);
          if (!mountedRef.current || generation !== generationRef.current) return;
          if (aheadCount() + workersRef.current < BUFFER_SIZE) {
            if (completed) ensureBufferRef.current();
            else if (retryTimerRef.current === null) {
              retryTimerRef.current = window.setTimeout(() => {
                retryTimerRef.current = null;
                ensureBufferRef.current();
              }, RETRY_BACKOFF_MS);
            }
          }
        }
      })();
    }
  }, [aheadCount, commit, schedulePrefetch, showAt]);

  ensureBufferRef.current = ensureBuffer;

  const fetchAndShow = useCallback(async () => {
    if (!mountedRef.current || advancingRef.current) return;
    advancingRef.current = true;
    lastActionRef.current = 'next';
    commit({ buffering: true, error: null, loadingDirection: 'next' });

    try {
      const deadline = Date.now() + FOREGROUND_DEADLINE_MS;
      for (let attempt = 0; attempt < FOREGROUND_ATTEMPTS; attempt += 1) {
        if (!mountedRef.current || Date.now() >= deadline) break;
        const generation = generationRef.current;
        try {
          const artwork = await getRandomArtwork();
          if (!mountedRef.current || generation !== generationRef.current) return;
          // Only show a candidate once its preview is confirmed to load. This
          // keeps dead hosts and broken records out of the foreground entirely.
          await preloadPreview(artwork);
          if (!mountedRef.current || generation !== generationRef.current) return;
          if (timelineRef.current.some((entry) => entry.artwork.id === artwork.id)) {
            throw new Error('Duplicate artwork');
          }
          timelineRef.current.push({ artwork, visited: false });
          showAt(timelineRef.current.length - 1);
          return;
        } catch {
          if (!mountedRef.current || generation !== generationRef.current) return;
          await sleep(300 * (attempt + 1));
        }
      }

      if (mountedRef.current) {
        commit({
          buffering: false,
          loadingDirection: null,
          initializing: false,
          error: 'Could not refresh the selection. Try again?',
        });
        ensureBufferRef.current();
      }
    } finally {
      advancingRef.current = false;
    }
  }, [commit, showAt]);

  const next = useCallback(() => {
    if (!mountedRef.current || stateRef.current.buffering || advancingRef.current) return;
    imageFailuresRef.current = 0;
    lastActionRef.current = 'next';

    const cursor = cursorRef.current;
    if (cursor + 1 < timelineRef.current.length) {
      showAt(cursor + 1);
      return;
    }

    void fetchAndShow();
  }, [fetchAndShow, showAt]);

  const loadPrevious = useCallback(
    async (target: Artwork, targetIndex: number) => {
      if (!mountedRef.current || advancingRef.current) return;
      advancingRef.current = true;
      const generation = generationRef.current;
      lastActionRef.current = 'previous';
      commit({ buffering: true, error: null, loadingDirection: 'previous' });

      try {
        await loadRecentImage(target.imageUrl);
        if (!mountedRef.current || generation !== generationRef.current) return;
        if (cursorRef.current !== targetIndex + 1) return;
        if (timelineRef.current[targetIndex]?.artwork.id !== target.id) return;
        showAt(targetIndex);
      } catch {
        if (!mountedRef.current || generation !== generationRef.current) return;
        lastActionRef.current = 'previous';
        commit({
          buffering: false,
          loadingDirection: null,
          error: 'Could not load the previous photo. Try again?',
        });
      } finally {
        advancingRef.current = false;
      }
    },
    [commit, showAt],
  );

  const previous = useCallback(() => {
    if (!mountedRef.current || stateRef.current.buffering || advancingRef.current) return;
    if (stateRef.current.current === null) return;

    const cursor = cursorRef.current;
    if (cursor <= 0) return;
    const target = timelineRef.current[cursor - 1];
    if (!target) return;

    imageFailuresRef.current = 0;
    pendingReplacementRef.current = false;
    lastActionRef.current = 'previous';

    if (isRecentImageReady(target.artwork.imageUrl)) {
      showAt(cursor - 1);
      return;
    }

    void loadPrevious(target.artwork, cursor - 1);
  }, [loadPrevious, showAt]);

  const handleImageReady = useCallback((readyId: string) => {
    const entry = timelineRef.current[cursorRef.current];
    if (entry && entry.artwork.id === readyId) {
      entry.visited = true;
      imageFailuresRef.current = 0;
    }
  }, []);

  const handleImageError = useCallback(
    (failedId: string) => {
      if (!mountedRef.current || stateRef.current.current?.id !== failedId) return;

      imageFailuresRef.current += 1;
      const timeline = timelineRef.current;
      const cursor = cursorRef.current;
      const entry = timeline[cursor];
      const isVisited = entry?.artwork.id === failedId && entry.visited;

      // After a burst of failures the network is likely the problem, not a
      // single bad record. Stop hot-looping and let the buffer retry quietly.
      if (imageFailuresRef.current >= MAX_IMAGE_FAILURES) {
        pendingReplacementRef.current = !isVisited;
        lastActionRef.current = isVisited ? 'reload' : 'next';
        commit({
          buffering: false,
          loadingDirection: null,
          error: 'Images are not loading. Check your connection and try again.',
        });
        ensureBufferRef.current();
        return;
      }

      // A photo that loaded before stays in the history: report the error and
      // let Retry reload the same image instead of skipping forward.
      if (isVisited) {
        pendingReplacementRef.current = false;
        lastActionRef.current = 'reload';
        commit({
          buffering: false,
          loadingDirection: null,
          error: 'This image could not be loaded. Try again?',
        });
        return;
      }

      pendingReplacementRef.current = true;
      lastActionRef.current = 'next';

      if (entry && entry.artwork.id === failedId) {
        // Drop the broken record and immediately slide in a healthy candidate.
        timeline.splice(cursor, 1);
        if (cursor < timeline.length) {
          showAt(cursor);
          return;
        }

        cursorRef.current = timeline.length > 0 ? timeline.length - 1 : -1;
        updateRetainedBehind();
        commit({
          queueCount: 0,
          canGoBack: cursorRef.current > 0,
        });
      } else {
        commit({ queueCount: Math.min(BUFFER_SIZE, aheadCount()) });
      }

      void fetchAndShow();
    },
    [aheadCount, commit, fetchAndShow, showAt, updateRetainedBehind],
  );

  const retry = useCallback(() => {
    if (!mountedRef.current || stateRef.current.buffering || advancingRef.current) return;
    clearRetryTimer();
    imageFailuresRef.current = 0;
    commit({ error: null });

    const action = lastActionRef.current;
    if (action === 'previous' && cursorRef.current > 0) {
      previous();
      return;
    }
    if (action === 'reload' && stateRef.current.current) {
      commit({ imageAttempt: stateRef.current.imageAttempt + 1 });
      return;
    }
    if (cursorRef.current + 1 < timelineRef.current.length) {
      next();
      return;
    }
    void fetchAndShow();
  }, [clearRetryTimer, commit, fetchAndShow, next, previous]);

  useEffect(() => {
    mountedRef.current = true;
    generationRef.current += 1;
    const generation = generationRef.current;

    const initialize = async () => {
      const deadline = Date.now() + FOREGROUND_DEADLINE_MS;
      for (let attempt = 0; attempt < FOREGROUND_ATTEMPTS; attempt += 1) {
        if (!mountedRef.current || generation !== generationRef.current) return;
        if (Date.now() >= deadline) break;
        try {
          // Metadata first, then a cheap preview probe. The card paints with
          // the cached preview while the full-resolution file streams in.
          const artwork = await getRandomArtwork();
          if (!mountedRef.current || generation !== generationRef.current) return;
          await preloadPreview(artwork);
          if (!mountedRef.current || generation !== generationRef.current) return;
          timelineRef.current.push({ artwork, visited: false });
          showAt(timelineRef.current.length - 1);
          return;
        } catch {
          if (!mountedRef.current || generation !== generationRef.current) return;
          await sleep(300 * (attempt + 1));
        }
      }

      if (!mountedRef.current || generation !== generationRef.current) return;
      commit({
        // Keep the skeleton visible: the buffer keeps retrying in the
        // background and will promote the first healthy candidate.
        initializing: stateRef.current.current === null,
        error: 'Sources are temporarily unavailable. Try again?',
      });
      ensureBufferRef.current();
    };

    const handleOnline = () => {
      if (!navigator.onLine) return;
      imageFailuresRef.current = 0;
      clearRetryTimer();
      ensureBufferRef.current();
    };

    void initialize();
    window.addEventListener('online', handleOnline);

    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      clearRetryTimer();
      if (prefetchTimerRef.current !== null) {
        window.clearTimeout(prefetchTimerRef.current);
        prefetchTimerRef.current = null;
      }
      window.removeEventListener('online', handleOnline);
      clearRecentImages();
    };
  }, [clearRetryTimer, commit, showAt]);

  return { ...state, next, previous, retry, handleImageError, handleImageReady };
}
