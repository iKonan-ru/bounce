// Дни повторяющегося события на устройстве, в том числе без сети. Тот же расчёт на сервере -
// pocketbase/pb_hooks/lib/recurrence.js; оба сверяет tests/recurrence.test.ts.
import { getIsoDayKey } from '@/shared/utils';
import {
  LAST_DAY,
  MONTH_STEPS,
  WEEK_LENGTH,
  WEEK_STEPS,
  WEEKDAYS,
} from '../constants/event';
import type { CalendarEvent } from '../types/event';
import type { Series } from '../types/occurrence';
import { getDayByNumber, getDayNumber, getMonday } from './days';

/** Повтор события для расчёта дней */
export function getSeries(event: CalendarEvent): Series {
  return {
    day: getIsoDayKey(event.day),
    repeat: event.repeat,
    days: event.repeat_days ?? [],
    until: getIsoDayKey(event.repeat_until),
    skipped: event.skipped ?? [],
  };
}

/** Дни недельного повтора с первого по последний номер */
function getWeekNumbers(
  series: Series,
  step: number,
  first: number,
  last: number
): number[] {
  const start = getDayNumber(getMonday(series.day));
  const passed = Math.max(0, Math.floor((first - start) / step));
  const numbers: number[] = [];
  for (let monday = start + passed * step; monday <= last; monday += step) {
    for (const [index, weekday] of WEEKDAYS.entries()) {
      if (series.days.includes(weekday)) {
        numbers.push(monday + index);
      }
    }
  }

  return numbers;
}

/** Дни месячного и годового повтора; в коротком месяце 31-е число - последний день */
function getMonthNumbers(
  series: Series,
  step: number,
  first: number,
  last: number
): number[] {
  const [year = 0, month = 0, date = 0] = series.day.split('-').map(Number);
  const [firstYear = 0, firstMonth = 0] = getDayByNumber(first)
    .split('-')
    .map(Number);
  const months = (firstYear - year) * 12 + firstMonth - month;
  const numbers: number[] = [];
  for (let index = Math.max(0, Math.floor(months / step)); ; index += 1) {
    const target = month - 1 + index * step;
    const length = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
    const day = new Date(Date.UTC(year, target, Math.min(date, length)));
    const dayNumber = getDayNumber(day.toISOString().slice(0, 10));

    if (dayNumber > last) {
      return numbers;
    }

    numbers.push(dayNumber);
  }
}

/** Номера дней повтора; лишние по краям отсекает getSeriesDays */
function getNumbers(series: Series, first: number, last: number): number[] {
  if (!series.repeat) {
    return [getDayNumber(series.day)];
  }

  const weekStep = WEEK_STEPS[series.repeat];

  if (weekStep) {
    return getWeekNumbers(series, weekStep * WEEK_LENGTH, first, last);
  }

  const monthStep = MONTH_STEPS[series.repeat];

  if (monthStep) {
    return getMonthNumbers(series, monthStep, first, last);
  }

  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/** Дни, в которые событие начинается, с from по to включительно */
export function getSeriesDays(
  series: Series,
  from: string,
  to: string
): string[] {
  const first = Math.max(getDayNumber(series.day), getDayNumber(from));
  const until = series.repeat ? series.until || LAST_DAY : series.day;
  const last = Math.min(getDayNumber(until), getDayNumber(to));

  if (first > last) {
    return [];
  }

  return getNumbers(series, first, last)
    .filter((dayNumber) => dayNumber >= first && dayNumber <= last)
    .map(getDayByNumber)
    .filter((day) => !series.skipped.includes(day));
}
