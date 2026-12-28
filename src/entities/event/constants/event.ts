import { EventsRepeatDaysOptions, EventsRepeatOptions } from '@/shared/api';
import type { EventRepeat, Weekday } from '../types/event';

/** Дни недели по порядку */
export const WEEKDAYS: readonly Weekday[] = [
  EventsRepeatDaysOptions.mon,
  EventsRepeatDaysOptions.tue,
  EventsRepeatDaysOptions.wed,
  EventsRepeatDaysOptions.thu,
  EventsRepeatDaysOptions.fri,
  EventsRepeatDaysOptions.sat,
  EventsRepeatDaysOptions.sun,
];

/** Дни недели коротко */
export const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: 'пн',
  tue: 'вт',
  wed: 'ср',
  thu: 'чт',
  fri: 'пт',
  sat: 'сб',
  sun: 'вс',
};

/** Недель между повторами */
export const WEEK_STEPS: Partial<Record<EventRepeat, number>> = {
  [EventsRepeatOptions.week]: 1,
  [EventsRepeatOptions.two_weeks]: 2,
};

/** Месяцев между повторами */
export const MONTH_STEPS: Partial<Record<EventRepeat, number>> = {
  [EventsRepeatOptions.month]: 1,
  [EventsRepeatOptions.year]: 12,
};

/** Последний день, в который бывают события: как на сервере */
export const LAST_DAY = '2100-12-31';

/** Дней в неделе */
export const WEEK_LENGTH = 7;
