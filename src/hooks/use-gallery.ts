import { useCallback, useEffect, useRef, useState } from 'react';
import type { Artwork } from '../types/artwork';
import { getRandomArtwork, preloadFullArtwork, preloadPreview } from '../services/artwork-service';

/** Number of ready-to-show candidates kept in memory. */
const BUFFER_SIZE = 6;
/** Candidates verified in parallel. Keeps the buffer warm without flooding APIs. */
const MAX_CONCURRENT_FILLS = 2;
const MAX_ATTEMPTS = 5;
const FOREGROUND_ATTEMPTS = 3;
const FOREGROUND_DEADLINE_MS = 12000;
const MAX_IMAGE_FAILURES = 4;
const RETRY_BACKOFF_MS = 2800;
const FULL_PREFETCH_DELAY_MS = 1400;

export interface GalleryState {
  current: Artwork | null;
  initializing: boolean;
  buffering: boolean;
  error: string | null;
  queueCount: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function useGallery() {
  const [state, setState] = useState<GalleryState>({
    current: null,
    initializing: true,
    buffering: false,
    error: null,
    queueCount: 0,
  });

  const stateRef = useRef(state);
  const queueRef = useRef<Artwork[]>([]);
  const workersRef = useRef(0);
  const mountedRef = useRef(false);
  const generationRef = useRef(0);
  const advancingRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const prefetchedUrlRef = useRef<string | null>(null);
  const pendingReplacementRef = useRef(false);
  const imageFailuresRef = useRef(0);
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

  // Warm the head of the buffer shortly after the current image settles, so the
  // next transition is instant without competing with the initial paint.
  const schedulePrefetch = useCallback(() => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
    }
    prefetchTimerRef.current = window.setTimeout(() => {
      prefetchTimerRef.current = null;
      if (!mountedRef.current || !navigator.onLine) return;
      if (document.visibilityState === 'hidden') return;
      const head = queueRef.current[0];
      if (!head || head.imageUrl === prefetchedUrlRef.current) return;
      prefetchedUrlRef.current = head.imageUrl;
      void preloadFullArtwork(head).catch(() => {
        prefetchedUrlRef.current = null;
      });
    }, FULL_PREFETCH_DELAY_MS);
  }, []);

  const ensureBuffer = useCallback(() => {
    if (!mountedRef.current) return;
    const generation = generationRef.current;

    while (
      workersRef.current < MAX_CONCURRENT_FILLS &&
      queueRef.current.length + workersRef.current < BUFFER_SIZE
    ) {
      workersRef.current += 1;

      void (async () => {
        let completed = false;
        try {
          for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
            if (!mountedRef.current || generation !== generationRef.current) return;
            if (queueRef.current.length >= BUFFER_SIZE) return;

            try {
              const artwork = await getRandomArtwork();
              if (!mountedRef.current || generation !== generationRef.current) return;
              // Cheap preview probe: rejects broken records before they reach the UI.
              await preloadPreview(artwork);
              if (!mountedRef.current || generation !== generationRef.current) return;
              if (queueRef.current.length >= BUFFER_SIZE) return;
              if (queueRef.current.some((item) => item.id === artwork.id)) return;

              queueRef.current.push(artwork);
              completed = true;

              // If the visible image broke — or the first screen never found a
              // healthy source — a recovered background candidate takes over.
              if (pendingReplacementRef.current || stateRef.current.current === null) {
                pendingReplacementRef.current = false;
                const replacement = queueRef.current.shift() ?? artwork;
                commit({
                  current: replacement,
                  initializing: false,
                  buffering: false,
                  error: null,
                  queueCount: queueRef.current.length,
                });
                ensureBufferRef.current();
              } else {
                commit({ queueCount: queueRef.current.length });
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
          if (queueRef.current.length + workersRef.current < BUFFER_SIZE) {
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
  }, [commit, schedulePrefetch]);

  ensureBufferRef.current = ensureBuffer;

  const fetchAndShow = useCallback(async () => {
    if (!mountedRef.current || advancingRef.current) return;
    advancingRef.current = true;
    commit({ buffering: true, error: null });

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
          pendingReplacementRef.current = false;
          commit({
            current: artwork,
            initializing: false,
            buffering: false,
            error: null,
            queueCount: queueRef.current.length,
          });
          ensureBufferRef.current();
          schedulePrefetch();
          return;
        } catch {
          if (!mountedRef.current || generation !== generationRef.current) return;
          await sleep(300 * (attempt + 1));
        }
      }

      if (mountedRef.current) {
        commit({
          buffering: false,
          initializing: false,
          error: 'Не удалось обновить подборку. Попробуем ещё раз?',
        });
        ensureBufferRef.current();
      }
    } finally {
      advancingRef.current = false;
    }
  }, [commit, schedulePrefetch]);

  const next = useCallback(() => {
    if (!mountedRef.current || stateRef.current.buffering) return;
    imageFailuresRef.current = 0;

    const candidate = queueRef.current.shift();
    if (candidate) {
      pendingReplacementRef.current = false;
      commit({
        current: candidate,
        error: null,
        buffering: false,
        queueCount: queueRef.current.length,
      });
      ensureBufferRef.current();
      schedulePrefetch();
      return;
    }

    void fetchAndShow();
  }, [commit, fetchAndShow, schedulePrefetch]);

  const handleImageReady = useCallback((readyId: string) => {
    if (stateRef.current.current?.id === readyId) {
      imageFailuresRef.current = 0;
    }
  }, []);

  const handleImageError = useCallback(
    (failedId: string) => {
      if (!mountedRef.current || stateRef.current.current?.id !== failedId) return;

      imageFailuresRef.current += 1;
      pendingReplacementRef.current = true;

      // After a burst of failures the network is likely the problem, not a
      // single bad record. Stop hot-looping and let the buffer retry quietly.
      if (imageFailuresRef.current >= MAX_IMAGE_FAILURES) {
        commit({
          buffering: false,
          error: 'Изображения не загружаются. Проверьте подключение и попробуйте снова.',
        });
        ensureBufferRef.current();
        return;
      }

      // Drop the broken record and immediately slide in a healthy candidate.
      queueRef.current = queueRef.current.filter((item) => item.id !== failedId);
      const candidate = queueRef.current.shift();

      if (candidate) {
        pendingReplacementRef.current = false;
        commit({
          current: candidate,
          error: null,
          buffering: false,
          queueCount: queueRef.current.length,
        });
        ensureBufferRef.current();
        schedulePrefetch();
        return;
      }

      commit({ queueCount: 0 });
      void fetchAndShow();
    },
    [commit, fetchAndShow, schedulePrefetch],
  );

  const retry = useCallback(() => {
    if (!mountedRef.current || stateRef.current.buffering) return;
    clearRetryTimer();
    imageFailuresRef.current = 0;
    commit({ error: null });

    if (queueRef.current.length > 0) {
      next();
      return;
    }
    void fetchAndShow();
  }, [clearRetryTimer, commit, fetchAndShow, next]);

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
          commit({ current: artwork, initializing: false, buffering: false, error: null });
          ensureBufferRef.current();
          schedulePrefetch();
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
        error: 'Источники временно недоступны. Попробуем ещё раз?',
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
    };
  }, [clearRetryTimer, commit, schedulePrefetch]);

  return { ...state, next, retry, handleImageError, handleImageReady };
}
