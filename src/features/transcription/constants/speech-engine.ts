// Без импортов из shared: этот файл попадает в поток распознавания.

/** Частота звука, на которой обучена модель */
export const SAMPLE_RATE = 16_000;

/** Кусок звука, который движок получает за раз: 5 секунд */
export const CHUNK_SAMPLES = 5 * SAMPLE_RATE;

/** Язык расшифровки */
export const SPEECH_LANGUAGE = 'ru';

/** Место под текст ошибки движка */
export const ENGINE_ERROR_BYTES = 512;
