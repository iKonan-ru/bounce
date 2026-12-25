import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { pausePlayer } from '@/features/player';
import { SECOND_MS } from '@/shared/constants';
import { useWakeLock } from '@/shared/hooks';
import { setIsRecording } from '@/shared/utils';
import {
  VOICE_CONSTRAINTS,
  VOICE_ERROR_TEXT,
  VOICE_MAX_MS,
  VOICE_TICK_MS,
} from '../constants/voice-recorder';
import type { UseVoiceRecorderResult } from '../types/voice-recorder';
import { createVoiceFile, getVoiceFormat } from '../utils/voice';

/** Выключить микрофон: гаснет и значок записи в телефоне */
function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

/**
 * Запись с микрофона
 *
 * Готовый файл отдаёт в onFinish. Звонок, блокировка телефона или уход со страницы обрывают
 * запись, но записанное не теряется; только "Отмена" её выбрасывает
 */
export function useVoiceRecorder(
  onFinish: (file: File) => void
): UseVoiceRecorderResult {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const isCancelledRef = useRef(false);
  const isMountedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  const isRecording = startedAt !== null;
  useWakeLock(isRecording);

  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  const stop = (): void => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (startedAt === null) {
      return;
    }

    const timer = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setSeconds(elapsed / SECOND_MS);

      if (elapsed >= VOICE_MAX_MS) {
        stop();
      }
    }, VOICE_TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, [startedAt]);

  const start = async (): Promise<void> => {
    const stream = await navigator.mediaDevices.getUserMedia(VOICE_CONSTRAINTS);

    // пока ждали разрешения, со страницы ушли
    if (!isMountedRef.current) {
      stopStream(stream);

      return;
    }

    try {
      const format = getVoiceFormat();

      if (!format) {
        throw new Error('нет подходящего формата записи');
      }

      const recorder = new MediaRecorder(stream, { mimeType: format.mime });
      const chunks: Blob[] = [];
      recorder.addEventListener('dataavailable', ({ data }) => {
        if (data.size > 0) {
          chunks.push(data);
        }
      });
      recorder.addEventListener('stop', () => {
        stopStream(stream);
        setIsRecording(false);
        setStartedAt(null);

        if (isCancelledRef.current) {
          return;
        }

        if (chunks.length === 0) {
          toast.error('Запись не получилась. Попробуйте ещё раз');

          return;
        }

        onFinishRef.current(createVoiceFile(chunks, format.extension));
      });
      isCancelledRef.current = false;
      recorderRef.current = recorder;
      // своя музыка из приложения не должна попасть в запись
      pausePlayer();
      recorder.start();
      setIsRecording(true);
      setSeconds(0);
      setStartedAt(Date.now());
    } catch (error) {
      stopStream(stream);

      throw error;
    }
  };

  const onStart = (): void => {
    setIsStarting(true);
    void start()
      .catch((error: unknown) => {
        console.error(error);
        const name = error instanceof Error ? error.name : '';
        toast.error(VOICE_ERROR_TEXT[name] ?? 'Не удалось начать запись');
      })
      .finally(() => {
        setIsStarting(false);
      });
  };

  return {
    isRecording,
    isStarting,
    seconds,
    onStart,
    onStop: stop,
    onCancel: () => {
      isCancelledRef.current = true;
      stop();
    },
  };
}
