import type { ReactNode } from 'react';
import { EmptyState } from '@/shared/ui';
import { useMonthList } from '../hooks/use-month-list';
import type { MonthListProps } from '../types/month-list';
import { DaySection } from './day-items';

/** Все записи открытого месяца по дням: стоят под сеткой на телефоне */
export function MonthList({
  month,
  selectedDay,
  byDay,
  jump,
  ...itemsProps
}: MonthListProps): ReactNode {
  const { days, setSection } = useMonthList({
    month,
    selectedDay,
    byDay,
    jump,
  });

  if (days.length === 0) {
    return <EmptyState>В этом месяце ничего не записано</EmptyState>;
  }

  return days.map((day) => (
    <div
      key={day}
      ref={(element) => setSection(day, element)}
      className="scroll-mt-4"
    >
      <DaySection day={day} items={byDay.get(day) ?? []} {...itemsProps} />
    </div>
  ));
}
