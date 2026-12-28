import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useWakeLock } from '@/shared/hooks';
import { setIsTranscribing } from '@/shared/utils';
import { checkIsModelSaved, loadSpeechFiles } from '../api/speech-files';
import { SAMPLE_RATE } from '../constants/speech-engine';
import { SPEECH_TOTAL_BYTES } from '../constants/speech-files';
import {
  PERCENT_SCALE,
  TRANSCRIPTION_MAX_MINUTES,
  TRANSCRIPTION_MAX_SECONDS,
} from '../constants/transcription';
import type {
  ActiveTranscription,
  UseTranscriptionParams,
  UseTranscriptionResult,
} from '../types/transcription';
import { TranscriptionPhase } from '../types/transcription';
import { decodeVoice, getDuration } from '../utils/audio';
import { checkCanTranscribe, recognize } from '../utils/recognize';

/** Запись длиннее предела: сказать об этом */
function checkIsTooLong(seconds: number): boolean {
  const isTooLong = seconds > TRANSCRIPTION_MAX_SECONDS;

  if (isTooLong) {
    toast.error(
      `Расшифровать можно запись до ${TRANSCRIPTION_MAX_MINUTES} минут`
    );
  }

  return isTooLong;
}

/**
 * Расшифровка голосовой заметки на устройстве: запись никуда не отправляется
 *
 * Готовый текст отдаёт в onFinish. Отмена, уход со страницы и убранная запись её обрывают
 */
export function useTranscription({
  files,
  onFinish,
}: UseTranscriptionParams): UseTranscriptionResult {
  const [active, setActive] = useState<ActiveTranscription | null>(null);
  const [percent, setPercent] = useState(0);
  const [doneFiles, setDoneFiles] = useState<readonly File[]>([]);
  const [askingFile, setAskingFile] = useState<File | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  // с погасшим экраном телефон остановил бы расшифровку
  useWakeLock(active !== null);

  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  const onCancel = (): void => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setActive(null);
    setIsTranscribing(false);
  };

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      controllerRef.current?.abort();
      setIsTranscribing(false);
    };
  }, []);

  const isRemoved = active !== null && !files.includes(active.file);
  useEffect(() => {
    if (isRemoved) {
      onCancel();
    }
  }, [isRemoved]);

  const transcribe = async (
    file: File,
    isSaved: boolean,
    signal: AbortSignal
  ): Promise<void> => {
    let received = 0;
    const speechFiles = await loadSpeechFiles(signal, (count) => {
      received += count;

      if (!isSaved) {
        const share = Math.min(1, received / SPEECH_TOTAL_BYTES);
        setPercent(Math.round(share * PERCENT_SCALE));
      }
    });
    signal.throwIfAborted();
    setPercent(0);
    setActive({ file, phase: TranscriptionPhase.Recognizing });
    const samples = await decodeVoice(file);

    // у части записей длительность в заголовках не указана
    if (checkIsTooLong(samples.length / SAMPLE_RATE)) {
      return;
    }

    const text = await recognize(
      { files: speechFiles, samples },
      signal,
      (fraction) => {
        setPercent(Math.round(fraction * PERCENT_SCALE));
      }
    );

    if (!text) {
      toast.error('В записи не нашлось слов');

      return;
    }

    onFinishRef.current(text);
    setDoneFiles((current) => [...current, file]);
  };

  const run = async (file: File, isSaved: boolean): Promise<void> => {
    // пока проверяли запись, со страницы ушли
    if (!isMountedRef.current) {
      return;
    }

    // двойное нажатие: остаётся одна расшифровка
    controllerRef.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    controllerRef.current = controller;
    setPercent(0);
    setActive({
      file,
      phase: isSaved
        ? TranscriptionPhase.Recognizing
        : TranscriptionPhase.Downloading,
    });
    setIsTranscribing(true);
    try {
      await transcribe(file, isSaved, signal);
    } catch (error) {
      if (signal.aborted) {
        return;
      }

      console.error(error);
      const isDownloaded = isSaved || (await checkIsModelSaved());
      toast.error(
        isDownloaded
          ? 'Не удалось расшифровать запись'
          : 'Модель не скачалась. Проверьте интернет и попробуйте ещё раз'
      );
    } finally {
      // отменённую сменила другая: её состояние не трогаем
      if (controllerRef.current === controller) {
        onCancel();
      }
    }
  };

  const start = async (file: File): Promise<void> => {
    if (checkIsTooLong(await getDuration(file))) {
      return;
    }

    if (await checkIsModelSaved()) {
      await run(file, true);

      return;
    }

    if (!navigator.onLine) {
      toast.error('Для первой расшифровки нужен интернет');

      return;
    }

    setAskingFile(file);
  };

  return {
    canTranscribe: checkCanTranscribe(),
    active,
    percent,
    doneFiles,
    isAsking: askingFile !== null,
    onStart: (file) => {
      void start(file).catch((error: unknown) => {
        console.error(error);
        toast.error('Не удалось расшифровать запись');
      });
    },
    onCancel,
    onDownloadConfirm: () => {
      setAskingFile(null);

      if (askingFile) {
        void run(askingFile, false);
      }
    },
    onAskingChange: (isOpen) => {
      if (!isOpen) {
        setAskingFile(null);
      }
    },
  };
}
