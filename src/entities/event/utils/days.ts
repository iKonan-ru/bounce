// Дни - строки "гггг-мм-дд", без часов и поясов.
import { DAY_MS } from '@/shared/constants';
import { WEEK_LENGTH, WEEKDAYS } from '../constants/event';
import type { Weekday } from '../types/event';

/** Номер дня: считать дни проще числами */
export function getDayNumber(day: string): number {
  return Math.round(new Date(`${day}T00:00:00Z`).getTime() / DAY_MS);
}

/** День по номеру */
export function getDayByNumber(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

/** День через столько дней */
export function addDays(day: string, count: number): string {
  return getDayByNumber(getDayNumber(day) + count);
}

/** Сколько дней от первого до второго */
export function getDaysBetween(from: string, to: string): number {
  return getDayNumber(to) - getDayNumber(from);
}

/** Место дня в неделе от понедельника: 0-6; 1970-01-01 - четверг */
function getWeekdayIndex(day: string): number {
  return (getDayNumber(day) + 3) % WEEK_LENGTH;
}

/** День недели */
export function getWeekday(day: string): Weekday {
  return WEEKDAYS[getWeekdayIndex(day)] ?? 'mon';
}

/** Понедельник той же недели */
export function getMonday(day: string): string {
  return addDays(day, -getWeekdayIndex(day));
}
