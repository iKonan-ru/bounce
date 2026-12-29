import type { ReactNode } from 'react';
import { getFullDayLabel, WEEKDAY_LABEL, WEEKDAYS } from '@/entities/event';
import { getMainCover, SongCover } from '@/entities/song';
import { MentionText } from '@/entities/user';
import { GROUP } from '@/shared/constants';
import { cn } from '@/shared/utils';
import { DAY_ITEMS_MAX } from '../constants/calendar';
import { useMonthSwipe } from '../hooks/use-month-swipe';
import type {
  MonthDayProps,
  MonthDaysProps,
  MonthGridProps,
  PhoneMonthDayProps,
} from '../types/calendar';
import { getItemKey } from '../utils/items';
import { getMonthDays, shiftMonth } from '../utils/month';
import { DeadlineLink } from './deadline-link';

/** Подпись дня для экранного диктора */
function getDayTitle(day: string, count: number): string {
  return count > 0
    ? `${getFullDayLabel(day)}, записей: ${count}`
    : getFullDayLabel(day);
}

/** День на телефоне: число и точки (у сроков - пустые внутри), нажатие выбирает день. Сегодня - синяя плитка */
function PhoneMonthDay({
  day,
  items,
  isToday,
  isOutside,
  isSelected,
  onDayClick,
}: PhoneMonthDayProps): ReactNode {
  const isTodaySelected = isToday && isSelected;

  return (
    <button
      type="button"
      aria-label={getDayTitle(day, items.length)}
      aria-current={isToday ? 'date' : undefined}
      aria-pressed={isSelected}
      onClick={() => onDayClick(day)}
      className={cn(
        // цвет числа - сразу: дни на стыке есть в обоих месяцах и мигали бы при листании
        'flex min-h-12.5 flex-col items-center gap-1 rounded-lg pt-1.5 transition-[background-color]',
        {
          'bg-led-cyan font-bold text-panel': isToday,
          'ring-2 ring-led-cyan ring-offset-2 ring-offset-panel':
            isTodaySelected,
          'bg-groove font-medium': isSelected && !isToday,
          'text-dim/60': isOutside && !isToday,
        }
      )}
    >
      {Number(day.slice(8))}
      <span className="flex h-1.5 gap-0.75">
        {items.slice(0, DAY_ITEMS_MAX).map((item) => {
          const isEvent = item.kind === 'event';

          return (
            <span
              key={getItemKey(item)}
              className={cn('size-1.5 rounded-full', {
                'bg-panel': isEvent && isToday,
                'bg-led-cyan': isEvent && !isToday,
                'border-[1.5px] border-dim': !isEvent,
                'border-panel': !isEvent && isToday,
              })}
            />
          );
        })}
      </span>
    </button>
  );
}

/** День на широком экране: события строками, сроки - без заливки; нажатие на пустое место открывает день */
function MonthDay({
  projectId,
  day,
  items,
  isToday,
  isOutside,
  onDayClick,
  onOpen,
}: MonthDayProps): ReactNode {
  const isCut = items.length > DAY_ITEMS_MAX;
  const shown = items.slice(0, isCut ? DAY_ITEMS_MAX - 1 : undefined);

  return (
    <div
      className={cn(
        'relative flex min-h-28 min-w-0 flex-col gap-0.5 border-r border-b border-border/70 p-1.5 dark:border-border/50 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0',
        { 'bg-led-cyan/10': isToday }
      )}
    >
      <button
        type="button"
        aria-label={getDayTitle(day, items.length)}
        aria-current={isToday ? 'date' : undefined}
        onClick={() => onDayClick(day)}
        className="absolute inset-0 transition-colors outline-none hover:bg-groove/30 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
      />
      <span
        className={cn(
          'pointer-events-none relative mb-0.5 flex h-6 w-max items-center gap-1.5 rounded-md px-1.5 text-sm',
          {
            'bg-led-cyan font-bold text-panel': isToday,
            'text-dim/60': isOutside && !isToday,
          }
        )}
      >
        {Number(day.slice(8))}
        {isToday && <span className="text-xs font-medium">сегодня</span>}
      </span>
      {shown.map((item) => {
        if (item.kind === 'deadline') {
          const { target, icon: Icon, isOverdue, title, note } = item.deadline;
          const song = target.kind === 'song' ? target.song : undefined;

          return (
            <DeadlineLink
              key={getItemKey(item)}
              deadline={item.deadline}
              projectId={projectId}
              title={note}
              className={cn(
                'relative flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-colors outline-none hover:bg-groove focus-visible:ring-2 focus-visible:ring-ring/50',
                { 'text-dim': !isOverdue, 'text-led-red': isOverdue }
              )}
            >
              {song && getMainCover(song) ? (
                <SongCover song={song} className="size-4 rounded-xs" />
              ) : (
                <Icon className="size-3 shrink-0" />
              )}
              <span className="truncate">
                <MentionText text={title} />
              </span>
            </DeadlineLink>
          );
        }

        const { occurrence } = item;

        return (
          <button
            key={getItemKey(item)}
            type="button"
            title={occurrence.event.title}
            onClick={() => onOpen(occurrence)}
            className="relative flex min-w-0 items-center gap-1.5 rounded-md bg-led-cyan/15 px-1.5 py-0.5 text-left text-xs transition-colors outline-none hover:bg-led-cyan/25 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {occurrence.startTime && (
              <span className="shrink-0 text-dim">{occurrence.startTime}</span>
            )}
            <span className="truncate font-medium">
              {occurrence.event.title}
            </span>
          </button>
        );
      })}
      {isCut && (
        <span className="pointer-events-none relative px-1.5 text-xs text-dim">
          ещё {items.length - shown.length}
        </span>
      )}
    </div>
  );
}

/** Дни одного месяца: шесть недель с понедельника */
function MonthDays({
  projectId,
  month,
  byDay,
  today,
  selectedDay,
  isPhone,
  onDayClick,
  onOpen,
}: MonthDaysProps): ReactNode {
  return (
    <div className={cn('grid grid-cols-7', { 'gap-0.75 p-1': isPhone })}>
      {getMonthDays(month).map((day) => {
        const dayProps = {
          day,
          items: byDay.get(day) ?? [],
          isToday: day === today,
          isOutside: !day.startsWith(month.slice(0, 7)),
          onDayClick,
        };

        return isPhone ? (
          <PhoneMonthDay
            key={day}
            {...dayProps}
            isSelected={day === selectedDay}
          />
        ) : (
          <MonthDay
            key={day}
            {...dayProps}
            projectId={projectId}
            onOpen={onOpen}
          />
        );
      })}
    </div>
  );
}

/** Сетка месяца; на телефоне месяцы листаются пальцем, соседние видны только во время жеста */
export function MonthGrid({
  onMonthShift,
  ...daysProps
}: MonthGridProps): ReactNode {
  const { month, isPhone } = daysProps;
  const swipe = useMonthSwipe({ month, isEnabled: isPhone, onMonthShift });

  return (
    <div className={GROUP}>
      <div
        aria-hidden="true"
        className="grid grid-cols-7 border-b border-border/70 py-2 text-center text-xs text-dim dark:border-border/50"
      >
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="capitalize">
            {WEEKDAY_LABEL[weekday]}
          </span>
        ))}
      </div>
      <div
        className={cn('relative', {
          'touch-pan-y touch-pinch-zoom': isPhone,
          'motion-safe:transition-transform motion-safe:duration-200':
            swipe.isSettling,
        })}
        style={swipe.style}
        onPointerDown={swipe.onPointerDown}
        onPointerMove={swipe.onPointerMove}
        onPointerUp={swipe.onPointerUp}
        onPointerCancel={swipe.onPointerCancel}
        onClickCapture={swipe.onClickCapture}
      >
        {swipe.isMoving && (
          <div inert className="absolute inset-y-0 right-full w-full">
            <MonthDays {...daysProps} month={shiftMonth(month, -1)} />
          </div>
        )}
        <MonthDays {...daysProps} />
        {swipe.isMoving && (
          <div inert className="absolute inset-y-0 left-full w-full">
            <MonthDays {...daysProps} month={shiftMonth(month, 1)} />
          </div>
        )}
      </div>
    </div>
  );
}
