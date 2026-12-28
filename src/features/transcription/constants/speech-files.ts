import { SpeechFile } from '../types/transcription';

/** Версия движка и модели: первые 8 знаков VERSION из tools/speech.sh */
const SPEECH_VERSION = '39021c53';

/** Папка с движком и моделью на сайте */
export const SPEECH_URL = `/speech/${SPEECH_VERSION}`;

/** Начало имени кэша: по нему находятся кэши прежних версий */
export const SPEECH_CACHE_PREFIX = 'bounce-speech-';

/** Кэш движка и модели; личных данных в нём нет, поэтому выход его не стирает */
export const SPEECH_CACHE = `${SPEECH_CACHE_PREFIX}${SPEECH_VERSION}`;

/** Имена файлов модели */
export const SPEECH_FILE_NAMES: Record<SpeechFile, string> = {
  [SpeechFile.Model]: 'en-ru-uk.tzf.gz',
  [SpeechFile.Pauses]: 'silero_vad.onnx.gz',
  [SpeechFile.Paragraphs]: 'tinypar.tpar.gz',
};

/** Сборка движка для браузеров с ускоренными вычислениями: вдвое быстрее обычной */
export const FAST_ENGINE_NAME = 'tinyasr-relaxed.wasm';

/** Обычная сборка движка */
export const PLAIN_ENGINE_NAME = 'tinyasr.wasm';

/** Крошечный модуль WebAssembly с ускоренной командой: браузер без неё его не примет */
export const FAST_ENGINE_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1,
  13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11,
]);

/** Сколько байт скачивается в первый раз */
export const SPEECH_TOTAL_BYTES = 36_940_000;

/** То же для человека */
export const SPEECH_SIZE_LABEL = '37 МБ';
