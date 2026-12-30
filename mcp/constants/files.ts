import { Collections } from '@/shared/api';
import { MINUTE_MS } from '@/shared/constants';

/** Начало адреса для скачивания; дальше ключ ссылки и имя файла */
export const DOWNLOAD_PATH = '/mcp/files/';

/** Сколько минут действует ссылка на скачивание */
export const DOWNLOAD_MINUTES = 15;

/** Сколько действует ссылка на скачивание, мс */
export const DOWNLOAD_MS = DOWNLOAD_MINUTES * MINUTE_MS;

/** Случайных байтов в ключе ссылки */
export const DOWNLOAD_KEY_BYTES = 32;

/** Картинка больше этого показывается уменьшенной: приложения ИИ не принимают крупные */
export const IMAGE_MAX_BYTES = 3 * 1024 * 1024;

/** Текстовый файл больше этого - только ссылкой: ответ приложения ИИ ограничивают */
export const TEXT_MAX_BYTES = 100 * 1024;

/** Предел части файла: больше не помещается в память сервера, когда части просят сразу несколько */
export const CHUNK_MAX_BYTES = 2 * 1024 * 1024;

/** Картинки, которые умеют смотреть модели */
export const IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

/** Файлы, которые можно прочитать как текст */
export const TEXT_NAME_RE = /\.(?:txt|md|csv|tsv|json|srt|vtt|lrc)$/i;

/** Размеры уменьшенных копий из схемы PocketBase */
export const THUMBS: Readonly<Record<string, string>> = {
  [Collections.Notes]: '480x0',
  [Collections.Projects]: '256x256',
  [Collections.Songs]: '600x600',
  [Collections.Videos]: '600x600',
  [Collections.VideoPosts]: '600x600',
};

/** Заголовки PocketBase, которые нужны при скачивании */
export const DOWNLOAD_HEADERS = [
  'accept-ranges',
  'content-length',
  'content-range',
  'content-type',
];
