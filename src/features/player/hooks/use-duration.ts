import { useState, useEffect } from 'react';
import { getAudioUrl } from '@/shared/api';
import type { KnownDuration, UseDurationResult } from '../types/audio-player';

/**
 * Длительность записи до запуска: читаются только её заголовки
 *
 * trackKey не меняется вместе с токеном в src: уже известная длительность заново не читается
 */
export function useDuration(
  src: string | undefined,
  trackKey: string
): UseDurationResult {
  const [known, setKnown] = useState<KnownDuration | null>(null);
  const duration = known?.key === trackKey ? known.duration : 0;
  const isKnown = duration > 0;
  useEffect(() => {
    if (!src || isKnown) {
      return;
    }

    let isActive = true;
    const audio = new Audio();
    audio.preload = 'metadata';
    const onMetadataLoad = (): void => {
      setKnown({ key: trackKey, duration: audio.duration });
    };
    audio.addEventListener('loadedmetadata', onMetadataLoad);
    void getReadableUrl(src).then((url) => {
      if (isActive) {
        audio.src = url;
      }
    });

    return () => {
      isActive = false;
      audio.removeEventListener('loadedmetadata', onMetadataLoad);
      audio.removeAttribute('src');
      audio.load();
    };
  }, [src, trackKey, isKnown]);

  return { duration };
}

/** Файл с устройства (blob:) читается как есть, файл с сервера - мимо service worker, если не сохранён */
async function getReadableUrl(src: string): Promise<string> {
  return src.startsWith('blob:') ? src : getAudioUrl(src);
}
