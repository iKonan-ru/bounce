import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { getMonthLabel } from '@/entities/event';
import { Button, Segmented } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { VIEW_OPTIONS } from '../constants/calendar';
import type { CalendarToolbarProps } from '../types/calendar';
import { CalendarView } from '../types/calendar';
import { ShowMenu } from './show-menu';

/** Месяц со стрелками и переключатель вида; на телефоне - в две строки */
export function CalendarToolbar({
  view,
  onViewChange,
  month,
  canGoToday,
  onTodayClick,
  onMonthShift,
  ...filter
}: CalendarToolbarProps): ReactNode {
  const isMonth = view === CalendarView.Month;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-1">
      {isMonth && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Предыдущий месяц"
          className="text-dim max-md:order-2"
          onClick={() => onMonthShift(-1)}
        >
          <ChevronLeft />
        </Button>
      )}
      <h3
        aria-live="polite"
        className={cn(
          'flex min-h-10 items-center px-1 font-semibold max-md:order-1 max-md:flex-1',
          // между стрелками: они не сдвигаются от длины названия месяца
          { 'md:min-w-40 md:justify-center': isMonth }
        )}
      >
        {isMonth ? getMonthLabel(month) : 'Ближайшие'}
      </h3>
      {isMonth && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Следующий месяц"
          className="text-dim max-md:order-2"
          onClick={() => onMonthShift(1)}
        >
          <ChevronRight />
        </Button>
      )}
      {isMonth && canGoToday && (
        <Button
          variant="ghost"
          className="max-md:order-1 max-md:px-2.5"
          onClick={onTodayClick}
        >
          Сегодня
        </Button>
      )}
      <div className="flex items-center gap-1 max-md:order-3 max-md:w-full md:ml-auto">
        <Segmented
          label="Вид календаря"
          options={VIEW_OPTIONS}
          value={view}
          onChange={onViewChange}
          className="max-md:flex-1 md:w-56"
        />
        <ShowMenu {...filter} />
      </div>
    </div>
  );
}
