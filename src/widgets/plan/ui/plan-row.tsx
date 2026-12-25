import type { ReactNode } from 'react';
import { AvatarStack } from '@/entities/project';
import { MentionText } from '@/entities/user';
import { Bucket } from '@/shared/types';
import { cn, getBucket } from '@/shared/utils';
import type { PlanRowProps } from '../types/plan-row';
import { getPlanDateLabel } from '../utils/plan-row';

/**
 * Строка раздела "Дела": отметка, что сделать, к чему относится, срок и кто делает
 *
 * Нажатие в любом месте, кроме отметки, открывает подробности
 */
export function PlanRow({
  mark,
  title,
  source,
  due,
  people,
  isDone,
  isGrouped,
  onOpen,
}: PlanRowProps): ReactNode {
  const bucket = getBucket(due, new Date());
  const isTodayRepeated = isGrouped && bucket === Bucket.Today;
  const dateLabel = isTodayRepeated ? '' : getPlanDateLabel(due, bucket);
  const isOverdue = bucket === Bucket.Overdue && !isDone;
  const titleClassName = cn('font-medium text-pretty break-words', {
    'font-normal text-dim': isDone,
  });
  const dateClassName = cn('text-sm whitespace-nowrap tabular-nums', {
    'text-led-red': isOverdue,
    'text-dim': !isOverdue,
  });
  const SourceIcon = source?.icon;

  return (
    <div className="flex items-center gap-3 pl-4 transition-colors hover:bg-groove/30">
      {mark}
      <button
        data-swipe-row
        type="button"
        onClick={onOpen}
        className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 text-left"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={titleClassName}>
            <MentionText text={title} />
          </span>
          {source && SourceIcon && (
            <span className="flex min-w-0 items-center gap-1.5 text-sm text-dim">
              <SourceIcon className="size-3.5 shrink-0" />
              <span className="truncate">{source.title}</span>
            </span>
          )}
        </span>
        {/* на телефоне друг под другом: названию остаётся больше места */}
        <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
          {dateLabel && <span className={dateClassName}>{dateLabel}</span>}
          <AvatarStack users={people} />
        </span>
      </button>
    </div>
  );
}
