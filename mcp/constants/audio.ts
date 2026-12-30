/** Обычное качество: песня помещается в один ответ и занимает меньше 4 МБ */
export const AUDIO_NORMAL = { bitrate: 96_000, seconds: 300 };

/** Для разбора сведения и мастеринга: лучший MP3, но части короче, иначе ответ слишком велик */
export const AUDIO_HIGH = { bitrate: 320_000, seconds: 120 };

/** Предел готового MP3, байты */
export const AUDIO_MAX_BYTES = 8 * 1024 * 1024;

/** Сколько ждать сжатия, мс */
export const AUDIO_TIMEOUT_MS = 55_000;

/** Вид готового звука */
export const AUDIO_TYPE = 'audio/mpeg';

/**
 * Что ffmpeg разрешено открывать
 *
 * Без списка плейлист, загруженный под видом записи, заставил бы его читать чужие адреса и файлы
 */
export const AUDIO_FORMATS =
  'wav,w64,mp3,flac,aac,ogg,mov,mp4,m4a,matroska,webm';

/** По сети - только к PocketBase */
export const AUDIO_PROTOCOLS = 'http,tcp';
