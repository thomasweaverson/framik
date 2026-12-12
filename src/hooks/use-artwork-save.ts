import { useEffect, useRef, useState } from 'react';
import type { Artwork } from '../types/artwork';
import type { SaveStatus } from '../types/save-status';
import { downloadArtwork } from '../services/download';

export function useArtworkSave(artwork: Artwork) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const saveTimerRef = useRef<number | null>(null);
  const artworkIdRef = useRef(artwork.id);

  artworkIdRef.current = artwork.id;

  useEffect(() => {
    setSaveStatus('idle');
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [artwork.id]);

  const save = async () => {
    if (saveStatus === 'saving') return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    setSaveStatus('saving');
    let nextStatus: SaveStatus = 'error';

    try {
      await downloadArtwork(artwork);
      nextStatus = 'saved';
    } catch {
      // Cross-origin files without CORS headers cannot be downloaded directly;
      // open the original photo so the browser can still save it.
      try {
        const opened = window.open(artwork.imageUrl, '_blank');
        if (opened) {
          opened.opener = null;
          nextStatus = 'fallback';
        }
      } catch {
        nextStatus = 'error';
      }
    }

    // The gallery may have moved on while the request was in flight.
    if (artworkIdRef.current !== artwork.id) return;

    setSaveStatus(nextStatus);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      setSaveStatus('idle');
    }, 4000);
  };

  return { saveStatus, save };
}
