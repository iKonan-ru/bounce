import { Repeat } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  getFullDayLabel,
  getNearDayLabel,
  getRepeatLabel,
} from '@/entities/event';
import { AvatarStack } from '@/entities/project';
import { SongCover } from '@/entities/song';
import { MentionText } from '@/entities/user';
import { GROUP_ROWS } from '@/shared/constants';
import { cn } from '@/shared/utils';
import type {
  DayItemsProps,
  DaySectionProps,
  DeadlineRowProps,
  EventRowProps,
} from '../types/calendar';
import { getItemKey } from '../utils/items';
import { DeadlineLink } from './deadline-link';

/** Строка события: время, название, повтор или подробности и участники, если не все */
function EventRow({ occurrence, people, onOpen }: EventRowProps): ReactNode {
  const { event, startTime, endTime } = occurrence;
  const repeatLabel = getRepeatLabel(event);
  const details = event.text || repeatLabel;
  const users = event.participants.flatMap((id) => people.get(id) ?? []);

  return (
    <button
      type="button"
      onClick={() => onOpen(occurrence)}
      className="flex min-h-15 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-groove/30"
    >
      <span className="flex w-12 shrink-0 flex-col text-sm leading-snug">
        {startTime ? (
          <>
            {startTime}
            <span className="text-dim">{endTime}</span>
          </>
        ) : (
          'Весь день'
        )}
      </span>
      <span
        aria-hidden="true"
        className="w-0.75 shrink-0 self-stretch rounded-full bg-led-cyan"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium text-pretty break-words">
          {event.title}
        </span>
        {details && (
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-dim">
            {repeatLabel && (
              <Repeat aria-label="Повторяется" className="size-3.5 shrink-0" />
            )}
            <span className="truncate">{details}</span>
          </span>
        )}
      </span>
      <AvatarStack users={users} />
    </button>
  );
}

/**
 * Строка срока: слева время публикации, обложка песни у релиза или значок
 *
 * Полоска у релиза - как у события, у остальных сроков - серая, у просроченных - красная
 */
function DeadlineRow({
  deadline,
  projectId,
  people,
}: DeadlineRowProps): ReactNode {
  const {
    target,
    icon: Icon,
    isOverdue,
    title,
    time,
    note,
    assignees,
  } = deadline;
  const users = assignees.flatMap((id) => people.get(id) ?? []);
  const isRelease = target.kind === 'song';

  return (
    <DeadlineLink
      deadline={deadline}
      projectId={projectId}
      className="flex min-h-15 w-full items-center gap-3 px-4 py-2.5 transition-colors hover:bg-groove/30"
    >
      <span
        className={cn('flex w-12 shrink-0 text-sm', {
          'text-dim': !isOverdue,
          'text-led-red': isOverdue,
        })}
      >
        {target.kind === 'song' ? (
          <SongCover song={target.song} />
        ) : (
          time || <Icon aria-hidden="true" className="mx-auto size-5" />
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn('w-0.75 shrink-0 self-stretch rounded-full', {
          'bg-led-cyan': isRelease,
          'bg-dim/40': !isRelease && !isOverdue,
          'bg-led-red': isOverdue,
        })}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-pretty break-words">
          <MentionText text={title} />
        </span>
        <span className="truncate text-sm text-dim">
          {isOverdue && <span className="text-led-red">Просрочено · </span>}
          {note}
        </span>
      </span>
      <AvatarStack users={users} />
    </DeadlineLink>
  );
}

/** Записи одного дня */
export function DayItems({
  items,
  projectId,
  people,
  onOpen,
}: DayItemsProps): ReactNode {
  if (items.length === 0) {
    return (
      <p className={`${GROUP_ROWS} px-4 py-7 text-center text-dim`}>
        Ничего не записано
      </p>
    );
  }

  return (
    <ul className={GROUP_ROWS}>
      {items.map((item) => (
        <li key={getItemKey(item)}>
          {item.kind === 'event' ? (
            <EventRow
              occurrence={item.occurrence}
              people={people}
              onOpen={onOpen}
            />
          ) : (
            <DeadlineRow
              deadline={item.deadline}
              projectId={projectId}
              people={people}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** День с заголовком: "Сегодня вторник, 29 декабря" */
export function DaySection({ day, ...props }: DaySectionProps): ReactNode {
  const near = getNearDayLabel(day);
  const label = getFullDayLabel(day);

  return (
    <section>
      <h3 className="mb-2 px-1 font-semibold">
        {near ? (
          <>
            {near}{' '}
            <span className="font-normal text-dim">{label.toLowerCase()}</span>
          </>
        ) : (
          label
        )}
      </h3>
      <DayItems {...props} />
    </section>
  );
}
