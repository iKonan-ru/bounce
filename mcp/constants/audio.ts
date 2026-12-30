/** Сколько секунд звука отдаётся за один вызов: песня обычно помещается целиком */
export const AUDIO_SECONDS = 300;

/** Поток MP3, бит в секунду: песню слышно хорошо, а пять минут занимают меньше 4 МБ */
export const AUDIO_BITRATE = 96_000;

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
