/** Файлы модели */
export enum SpeechFile {
  /** Распознавание речи */
  Model = 'model',
  /** Поиск пауз */
  Pauses = 'pauses',
  /** Деление на абзацы */
  Paragraphs = 'paragraphs',
}

/** Чем занята расшифровка */
export enum TranscriptionPhase {
  /** Скачивается модель, один раз на устройство */
  Downloading = 'downloading',
  /** Распознаётся запись */
  Recognizing = 'recognizing',
}

/** Движок и модель, готовые к запуску */
export interface SpeechFiles extends Record<SpeechFile, ArrayBuffer> {
  engine: ArrayBuffer;
}

/** Задание потоку распознавания */
export interface SpeechJob {
  files: SpeechFiles;
  /** Звук 16 кГц, один канал */
  samples: Float32Array<ArrayBuffer>;
}

/** Ответ потока распознавания */
export type SpeechMessage =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; text: string }
  | { type: 'error'; message: string };

/** Слово расшифровки; перенос абзаца приходит отдельным словом */
export interface SpeechWord {
  text: string;
}

// имена функций задаёт движок
/* eslint-disable @typescript-eslint/naming-convention */
/** Функции движка (include/tinyasr.h): указатели и длины - числа */
export interface SpeechEngine {
  memory: WebAssembly.Memory;
  tinyasr_alloc: (length: number) => number;
  tinyasr_dealloc: (pointer: number, length: number) => void;
  tinyasr_load: (
    model: number,
    modelLength: number,
    pauses: number,
    pausesLength: number,
    error: number,
    errorLength: number
  ) => number;
  tinyasr_set_para: (
    models: number,
    paragraphs: number,
    paragraphsLength: number,
    error: number,
    errorLength: number
  ) => number;
  tinyasr_file_new: (
    models: number,
    language: number,
    beam: number,
    error: number,
    errorLength: number
  ) => number;
  tinyasr_file_push: (file: number, samples: number, length: number) => void;
  tinyasr_file_next: (file: number) => number;
  tinyasr_file_finish: (file: number) => void;
}
/* eslint-enable @typescript-eslint/naming-convention */

/** Голосовая запись: файл с устройства или адрес файла на сервере */
export type VoiceSource = File | string;

/** Расшифровка, которая идёт сейчас */
export interface ActiveTranscription {
  source: VoiceSource;
  phase: TranscriptionPhase;
}

/** Параметры расшифровки */
export interface UseTranscriptionParams {
  /** Записи формы: убранная запись больше не расшифровывается */
  sources?: readonly VoiceSource[];
  onFinish: (text: string) => void;
}

/** Состояние и действия расшифровки */
export interface UseTranscriptionResult {
  /** Браузер умеет расшифровывать */
  canTranscribe: boolean;
  active: ActiveTranscription | null;
  percent: number;
  /** Расшифровывается запись в другом месте: вторую начать нельзя */
  isOtherRunning: boolean;
  /** Открыто окно "Скачать модель?" */
  isAsking: boolean;
  onStart: (source: VoiceSource) => void;
  onCancel: () => void;
  onDownloadConfirm: () => void;
  onAskingChange: (isOpen: boolean) => void;
}

/** Пропсы значка расшифровки */
export interface TranscriptionButtonProps {
  transcription: UseTranscriptionResult;
  /** Расшифровывается именно эта запись */
  isActive: boolean;
  /** Текст под записью раскрыт */
  isOpen?: boolean;
  /** Текст уже есть: значок его показывает и сворачивает */
  hasText?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/** Пропсы значка "в текст" */
export interface SpeechToTextIconProps {
  className?: string;
}

/** Пропсы хода расшифровки внутри значка */
export interface StopIconProps {
  percent: number;
}

/** Пропсы окна загрузки модели */
export interface ModelDialogProps {
  transcription: UseTranscriptionResult;
}
