import type { DayItemsProps, UseCalendarPageResult } from './calendar';

/** Пропсы записей месяца под сеткой */
export interface MonthListProps
  extends
    Pick<UseCalendarPageResult, 'month' | 'selectedDay' | 'byDay' | 'jump'>,
    Omit<DayItemsProps, 'items'> {}
