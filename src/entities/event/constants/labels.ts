/** Дни событий - без часов, поэтому считаются и подписываются в UTC */
const DATE_LOCALE = 'ru-RU';

/** "вторник, 29 декабря" */
export const FULL_DAY_FORMAT = new Intl.DateTimeFormat(DATE_LOCALE, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "вт, 29 декабря" */
export const SHORT_DAY_FORMAT = new Intl.DateTimeFormat(DATE_LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "29 декабря" */
export const DAY_MONTH_FORMAT = new Intl.DateTimeFormat(DATE_LOCALE, {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "декабрь" */
export const MONTH_FORMAT = new Intl.DateTimeFormat(DATE_LOCALE, {
  month: 'long',
  timeZone: 'UTC',
});
