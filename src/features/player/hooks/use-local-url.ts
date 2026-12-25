import { useEffect, useState } from 'react';
import { stopTrack } from '../store/player';

/** Ссылка на ещё не отправленный файл; файл убрали или отправили - он перестаёт и играть */
export function useLocalUrl(
  file: File | undefined,
  trackKey: string
): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file) {
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);

    return () => {
      stopTrack(trackKey);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file, trackKey]);

  return url;
}
