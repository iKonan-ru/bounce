import { EventsRepeatOptions } from '@/shared/api';
import { getDayKey, getIsoDayKey } from '@/shared/utils';
import { WEEKDAY_LABEL, WEEKDAYS } from '../constants/event';
import {
  DAY_MONTH_FORMAT,
  FULL_DAY_FORMAT,
  MONTH_FORMAT,
  SHORT_DAY_FORMAT,
} from '../constants/labels';
import type { CalendarEvent } from '../types/event';
import type { Occurrence } from '../types/occurrence';
import { addDays } from './days';

/** С большой буквы */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Подпись дня; год - только если он не текущий */
function formatDay(day: string, format: Intl.DateTimeFormat): string {
  const label = format.format(new Date(`${day}T00:00:00Z`));
  const year = day.slice(0, 4);

  return year === String(new Date().getFullYear()) ? label : `${label} ${year}`;
}

/** "29 декабря" */
export function getDayLabel(day: string): string {
  return formatDay(day, DAY_MONTH_FORMAT);
}

/** "Вторник, 29 декабря" */
export function getFullDayLabel(day: string): string {
  return capitalize(formatDay(day, FULL_DAY_FORMAT));
}

/** "Вт, 29 декабря" */
export function getShortDayLabel(day: string): string {
  return capitalize(formatDay(day, SHORT_DAY_FORMAT));
}

/** "Сегодня" или "Завтра"; остальные дни - пусто */
export function getNearDayLabel(day: string): string {
  const today = getDayKey(new Date());

  if (day === today) {
    return 'Сегодня';
  }

  return day === addDays(today, 1) ? 'Завтра' : '';
}

/** "Декабрь 2026" по любому дню месяца */
export function getMonthLabel(day: string): string {
  const month = MONTH_FORMAT.format(new Date(`${day}T00:00:00Z`));

  return `${capitalize(month)} ${day.slice(0, 4)}`;
}

/** Когда событие: день и время или дни */
export function getOccurrenceLabel(occurrence: Occurrence): string {
  const { day, endDay, startTime, endTime, isOvernight } = occurrence;

  if (endDay > day) {
    return `${getShortDayLabel(day)} - ${formatDay(endDay, SHORT_DAY_FORMAT)}`;
  }

  if (!startTime) {
    return `${getFullDayLabel(day)}, весь день`;
  }

  const overnight = isOvernight ? ' (на следующий день)' : '';

  return `${getFullDayLabel(day)}, ${startTime} - ${endTime}${overnight}`;
}

/** Повтор без последнего дня */
function getRepeatBase(event: CalendarEvent): string {
  const day = getIsoDayKey(event.day);
  const days = WEEKDAYS.filter((weekday) => event.repeat_days.includes(weekday))
    .map((weekday) => WEEKDAY_LABEL[weekday])
    .join(', ');

  switch (event.repeat) {
    case EventsRepeatOptions.day:
      return 'Каждый день';
    case EventsRepeatOptions.week:
      return `Каждую неделю: ${days}`;
    case EventsRepeatOptions.two_weeks:
      return `Раз в 2 недели: ${days}`;
    case EventsRepeatOptions.month:
      return `Каждый месяц, ${Number(day.slice(8))}-го`;
    case EventsRepeatOptions.year:
      return `Каждый год, ${DAY_MONTH_FORMAT.format(new Date(`${day}T00:00:00Z`))}`;
    default:
      return '';
  }
}

/** Повтор словами: "Каждую неделю: вт, чт, до 31 марта 2027"; без повтора - пусто */
export function getRepeatLabel(event: CalendarEvent): string {
  const base = getRepeatBase(event);
  const until = getIsoDayKey(event.repeat_until);

  return base && until ? `${base}, до ${getDayLabel(until)}` : base;
}
