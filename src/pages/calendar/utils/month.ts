import { addDays, getMonday } from '@/entities/event';
import { GRID_DAYS } from '../constants/calendar';

/** Первый день месяца */
export function getMonthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Первый день месяца через столько месяцев */
export function shiftMonth(month: string, count: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);

  return new Date(Date.UTC(year, number - 1 + count, 1))
    .toISOString()
    .slice(0, 10);
}

/** Дни сетки месяца: с понедельника, шесть недель */
export function getMonthDays(month: string): string[] {
  const first = getMonday(month);

  return Array.from({ length: GRID_DAYS }, (_, index) => addDays(first, index));
}
