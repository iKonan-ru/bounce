import { MINUTE_MS, SECOND_MS } from '@/shared/constants';

/** Самая длинная запись для расшифровки: длиннее телефону может не хватить памяти */
export const TRANSCRIPTION_MAX_MINUTES = 10;

/** То же в секундах */
export const TRANSCRIPTION_MAX_SECONDS =
  (TRANSCRIPTION_MAX_MINUTES * MINUTE_MS) / SECOND_MS;

/** Сколько ждать длительность записи от браузера */
export const DURATION_TIMEOUT_MS = 3 * SECOND_MS;

/** Процентов в целом */
export const PERCENT_SCALE = 100;
