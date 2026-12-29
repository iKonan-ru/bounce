import type { SegmentedOption } from '@/shared/types';
import type { CalendarFilter } from '../types/calendar';
import { CalendarView } from '../types/calendar';

/** Список ближайших открывается первым */
export const VIEW_OPTIONS: readonly SegmentedOption<CalendarView>[] = [
  { value: CalendarView.List, label: 'Список' },
  { value: CalendarView.Month, label: 'Месяц' },
];

/** Сначала показано всё */
export const FULL_FILTER: CalendarFilter = {
  hasEvents: true,
  hasDeadlines: true,
  isMine: false,
};

/** Шесть недель в сетке: высота не меняется от месяца к месяцу */
export const GRID_DAYS = 42;

/** Сколько записей помещается в день сетки; больше - последнюю строку занимает "ещё N" */
export const DAY_ITEMS_MAX = 3;

/** Сколько дней с записями в списке сначала и добавляется кнопкой */
export const LIST_DAYS = 15;

/** На сколько дней вперёд смотрит список */
export const LIST_RANGE = 366;
