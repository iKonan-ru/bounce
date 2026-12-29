import { getPlural } from '@/shared/utils';
import {
  DAY_MINUTES,
  HOUR_MINUTES,
  WEEK_MINUTES,
} from '../constants/reminders';
import type { CalendarEvent } from '../types/event';

/** За какой срок: "час", "2 часа", "неделю" */
function getSpanLabel(minutes: number): string {
  const units: [number, string, string, string][] = [
    [WEEK_MINUTES, 'неделю', 'недели', 'недель'],
    [DAY_MINUTES, 'день', 'дня', 'дней'],
    [HOUR_MINUTES, 'час', 'часа', 'часов'],
  ];
  const [size, one, few, many] = units.find(
    ([unit]) => minutes % unit === 0
  ) ?? [1, 'минуту', 'минуты', 'минут'];
  const count = minutes / size;

  return count === 1 ? one : `${count} ${getPlural(count, one, few, many)}`;
}

/**
 * Напоминание словами: "За час", "Накануне в 19:00"
 *
 * Хранятся минуты до начала, у события на весь день - до полуночи его первого дня
 */
export function getReminderLabel(minutes: number, isAllDay: boolean): string {
  if (!isAllDay) {
    return minutes === 0 ? 'В момент начала' : `За ${getSpanLabel(minutes)}`;
  }

  const days = Math.ceil(minutes / DAY_MINUTES);
  const clock = days * DAY_MINUTES - minutes;
  const time = [Math.floor(clock / HOUR_MINUTES), clock % HOUR_MINUTES]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  if (days <= 1) {
    return `${days === 1 ? 'Накануне' : 'В этот день'} в ${time}`;
  }

  return `За ${getSpanLabel(days * DAY_MINUTES)} в ${time}`;
}

/** Напоминания события; у созданных до их появления - пусто */
export function getEventReminders(event: CalendarEvent): number[] {
  return event.reminders ?? [];
}

/** Человек выключил себе напоминания об этом событии */
export function checkIsMuted(event: CalendarEvent, userId: string): boolean {
  return event.muted?.includes(userId) ?? false;
}
