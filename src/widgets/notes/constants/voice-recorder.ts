import { MINUTE_MS, SECOND_MS } from '@/shared/constants';

/**
 * Форматы записи по порядку и расширения файлов
 *
 * MP4 - первым: он играет на всех устройствах и хранит длительность, а у записи WebM её нет
 */
export const VOICE_FORMATS: readonly { mime: string; extension: string }[] = [
  { mime: 'audio/mp4;codecs=mp4a.40.2', extension: 'm4a' },
  { mime: 'audio/mp4', extension: 'm4a' },
  { mime: 'audio/ogg;codecs=opus', extension: 'ogg' },
  { mime: 'audio/webm', extension: 'webm' },
];

/** Обработка для звонков портит пение и инструменты - выключена */
export const VOICE_CONSTRAINTS: MediaStreamConstraints = {
  audio: { echoCancellation: false, noiseSuppression: false },
};

/** Начало имени файла голосовой заметки */
export const VOICE_NAME_PREFIX = 'Голосовая заметка';

/** Забытая запись останавливается сама и сохраняется */
export const VOICE_MAX_MS = 60 * MINUTE_MS;

/** Как часто обновляется время записи */
export const VOICE_TICK_MS = SECOND_MS / 4;

/** Почему микрофон не включился, по имени ошибки браузера */
export const VOICE_ERROR_TEXT: Partial<Record<string, string>> = {
  NotAllowedError:
    'Нет доступа к микрофону. Разрешите его для Bounce в настройках',
  NotFoundError: 'Микрофон не найден',
};
