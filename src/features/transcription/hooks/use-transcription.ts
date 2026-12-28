import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { toast } from 'sonner';
import { useWakeLock } from '@/shared/hooks';
import { checkIsModelSaved, loadSpeechFiles } from '../api/speech-files';
import { SAMPLE_RATE } from '../constants/speech-engine';
import { SPEECH_TOTAL_BYTES } from '../constants/speech-files';
import {
  PERCENT_SCALE,
  TRANSCRIPTION_MAX_MINUTES,
  TRANSCRIPTION_MAX_SECONDS,
} from '../constants/transcription';
import { getCurrent, setCurrent, subscribe } from '../store/transcription';
import type {
  ActiveTranscription,
  UseTranscriptionParams,
  UseTranscriptionResult,
  VoiceSource,
} from '../types/transcription';
import { TranscriptionPhase } from '../types/transcription';
import { decodeVoice, getDuration, readVoice } from '../utils/audio';
import { explain, TranscriptionError } from '../utils/errors';
import { checkCanTranscribe, recognize } from '../utils/recognize';

/** Почему расшифровка не удалась, если причина неизвестна */
const FAILED_MESSAGE = 'Не удалось расшифровать запись';

/** Запись длиннее предела - ошибка */
function validateDuration(seconds: number): void {
  if (seconds > TRANSCRIPTION_MAX_SECONDS) {
    throw new TranscriptionError(
      `Расшифровать можно запись до ${TRANSCRIPTION_MAX_MINUTES} минут`
    );
  }
}

/**
 * Расшифровка голосовой заметки на устройстве: запись никуда не отправляется
 *
 * Готовый текст отдаёт в onFinish. Отмена, уход со страницы и убранная запись её обрывают
 */
export function useTranscription({
  sources,
  onFinish,
}: UseTranscriptionParams): UseTranscriptionResult {
  const [active, setActive] = useState<ActiveTranscription | null>(null);
  const [percent, setPercent] = useState(0);
  const [askingSource, setAskingSource] = useState<VoiceSource | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const onFinishRef = useRef(onFinish);
  const isAnyRunning = useSyncExternalStore(
    subscribe,
    () => getCurrent() !== null
  );
  // с погасшим экраном телефон остановил бы расшифровку
  useWakeLock(active !== null);

  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  /** Остановить свою расшифровку; чужую не трогает */
  const stop = useCallback((): void => {
    const controller = controllerRef.current;

    if (!controller) {
      return;
    }

    controller.abort();
    controllerRef.current = null;
    setCurrent(null);
  }, []);

  const onCancel = useCallback((): void => {
    stop();
    setActive(null);
  }, [stop]);

  useEffect(() => stop, [stop]);

  const isRemoved =
    active !== null && sources?.includes(active.source) === false;
  useEffect(() => {
    if (isRemoved) {
      onCancel();
    }
  }, [isRemoved, onCancel]);

  const transcribe = async (
    source: VoiceSource,
    isConfirmed: boolean,
    signal: AbortSignal
  ): Promise<void> => {
    validateDuration(await getDuration(source));
    const isSaved = await checkIsModelSaved();
    signal.throwIfAborted();

    if (!isSaved && !navigator.onLine) {
      throw new TranscriptionError('Для первой расшифровки нужен интернет');
    }

    if (!isSaved && !isConfirmed) {
      setAskingSource(source);

      return;
    }

    if (!isSaved) {
      setActive({ source, phase: TranscriptionPhase.Downloading });
    }

    let received = 0;
    const files = await explain(
      loadSpeechFiles(signal, (count) => {
        received += count;

        if (!isSaved) {
          const share = Math.min(1, received / SPEECH_TOTAL_BYTES);
          setPercent(Math.round(share * PERCENT_SCALE));
        }
      }),
      'Модель не скачалась. Проверьте интернет и попробуйте ещё раз'
    );
    signal.throwIfAborted();
    setPercent(0);
    setActive({ source, phase: TranscriptionPhase.Recognizing });
    const voice = await explain(
      readVoice(source, signal),
      'Запись не скачалась. Проверьте интернет и попробуйте ещё раз'
    );
    // при медленной связи длительность могла не успеть прийти, а в части записей её нет вовсе
    validateDuration(await getDuration(voice));
    const samples = await decodeVoice(voice);
    validateDuration(samples.length / SAMPLE_RATE);
    const text = await recognize({ files, samples }, signal, (fraction) => {
      setPercent(Math.round(fraction * PERCENT_SCALE));
    });

    if (!text) {
      throw new TranscriptionError('В записи не нашлось слов');
    }

    onFinishRef.current(text);
  };

  const run = async (
    source: VoiceSource,
    isConfirmed: boolean
  ): Promise<void> => {
    if (getCurrent()) {
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setCurrent(controller);
    setPercent(0);
    setActive({ source, phase: TranscriptionPhase.Recognizing });
    try {
      await transcribe(source, isConfirmed, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error(error);
        toast.error(
          error instanceof TranscriptionError ? error.message : FAILED_MESSAGE
        );
      }
    } finally {
      // отменённая уже остановлена, и могла начаться другая
      if (controllerRef.current === controller) {
        onCancel();
      }
    }
  };

  return {
    canTranscribe: checkCanTranscribe(),
    active,
    percent,
    isOtherRunning: isAnyRunning && active === null,
    isAsking: askingSource !== null,
    onStart: (source) => {
      void run(source, false);
    },
    onCancel,
    onDownloadConfirm: () => {
      setAskingSource(null);

      if (askingSource) {
        void run(askingSource, true);
      }
    },
    onAskingChange: (isOpen) => {
      if (!isOpen) {
        setAskingSource(null);
      }
    },
  };
}
