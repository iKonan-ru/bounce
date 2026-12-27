// Пределы файлов - те же, что в схеме PocketBase.
import { BYTES_IN_MEGABYTE } from './format';

/** Аудио в заметке: не больше 200 МБ */
export const MAX_AUDIO_BYTES = 200 * BYTES_IN_MEGABYTE;

/** Все файлы одной заметки вместе: не больше 300 МБ (проверяет и сервер, pb_hooks/lib/notes.js) */
export const MAX_NOTE_BYTES = 300 * BYTES_IN_MEGABYTE;

/** Финальная версия трека в блоке релиза: WAV 24 бита и 96 кГц - это до 35 МБ в минуту */
export const MAX_RELEASE_AUDIO_BYTES = 300 * BYTES_IN_MEGABYTE;

/** Картинка: не больше 20 МБ */
export const MAX_IMAGE_BYTES = 20 * BYTES_IN_MEGABYTE;

/** Аудиофайлов в одной заметке */
export const MAX_AUDIO_FILES = 5;

/** Картинок в одной заметке */
export const MAX_IMAGE_FILES = 10;

/** Обложек у песни */
export const MAX_COVERS = 30;

/** Картинки в диалоге выбора файла (атрибут accept); проверяет всё равно сервер */
export const IMAGE_ACCEPT = 'image/*';

/** Документ в заметке: не больше 100 МБ */
export const MAX_DOCUMENT_BYTES = 100 * BYTES_IN_MEGABYTE;

/** Документов в одной заметке */
export const MAX_DOCUMENT_FILES = 10;

/** Картинки заметки; расширения - для систем, где тип файла неизвестен */
export const NOTE_IMAGE_ACCEPT = `${IMAGE_ACCEPT},.heic,.heif`;

/** Аудио заметки */
export const NOTE_AUDIO_ACCEPT = 'audio/*,.wav,.mp3,.flac,.m4a,.aac,.ogg,.opus';

/** Документы заметки: только по расширению, то же проверяет сервер (pb_hooks/lib/notes.js) */
export const DOCUMENT_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.md,.csv,.pages,.numbers,.key';

/** Типы документов: пока файл переносят, имя скрыто и виден только тип */
export const DOCUMENT_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.presentation',
  'application/rtf',
  'text/rtf',
  'text/plain',
  'text/markdown',
  'text/csv',
].join(',');

/** Обложка для релиза - только JPEG (схема PocketBase, 1762100000_release.js) */
export const RELEASE_COVER_ACCEPT = 'image/jpeg';

/** Финальный звук релиза: WAV или MP3 (1763300000_release_mp3.js) */
export const RELEASE_AUDIO_ACCEPT =
  '.wav,.mp3,audio/wav,audio/x-wav,audio/wave,audio/mpeg';
