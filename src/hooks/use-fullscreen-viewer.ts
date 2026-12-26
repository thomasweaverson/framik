import { useCallback, useEffect, useRef, useState } from 'react';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function getNativeFullscreenElement(): Element | null {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function requestNativeFullscreen(): void {
  const element = document.documentElement as FullscreenElement;
  try {
    if (typeof element.requestFullscreen === 'function') {
      void element.requestFullscreen().catch(() => undefined);
    } else if (typeof element.webkitRequestFullscreen === 'function') {
      void element.webkitRequestFullscreen();
    }
  } catch {
    // The CSS overlay still fills the viewport without native fullscreen.
  }
}

function exitNativeFullscreen(): void {
  if (!getNativeFullscreenElement()) return;
  const doc = document as FullscreenDocument;
  try {
    if (typeof doc.exitFullscreen === 'function') {
      void doc.exitFullscreen().catch(() => undefined);
    } else if (typeof doc.webkitExitFullscreen === 'function') {
      void doc.webkitExitFullscreen();
    }
  } catch {
    // The browser may already be leaving fullscreen.
  }
}

/**
 * Fullscreen image viewer state with several standard exit paths: the close
 * button, Escape, browser/phone Back (history entry), and leaving native
 * fullscreen.
 */
export function useFullscreenViewer() {
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const historyPushedRef = useRef(false);
  const skipPopRef = useRef(0);

  const close = useCallback((fromHistory = false) => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setActive(false);

    if (historyPushedRef.current && !fromHistory) {
      historyPushedRef.current = false;
      skipPopRef.current += 1;
      window.history.back();
    } else {
      historyPushedRef.current = false;
    }

    exitNativeFullscreen();
  }, []);

  const open = useCallback(() => {
    if (activeRef.current) return;
    activeRef.current = true;
    setActive(true);

    try {
      const currentState = window.history.state;
      const baseState =
        typeof currentState === 'object' && currentState !== null ? currentState : {};
      window.history.pushState({ ...baseState, framikFullscreen: true }, '');
      historyPushedRef.current = true;
    } catch {
      historyPushedRef.current = false;
    }

    requestNativeFullscreen();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      if (skipPopRef.current > 0) {
        skipPopRef.current -= 1;
        return;
      }
      if (activeRef.current) close(true);
    };

    const handleFullscreenChange = () => {
      if (activeRef.current && !getNativeFullscreenElement()) {
        close();
      }
    };

    window.addEventListener('popstate', handlePopState);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [close]);

  useEffect(() => {
    if (!active) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, close]);

  return { active, open, close };
}
