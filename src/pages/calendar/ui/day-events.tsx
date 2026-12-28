import { Repeat } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  getFullDayLabel,
  getNearDayLabel,
  getRepeatLabel,
} from '@/entities/event';
import { AvatarStack } from '@/entities/project';
import { GROUP_ROWS } from '@/shared/constants';
import type {
  DayEventsProps,
  DaySectionProps,
  EventRowProps,
} from '../types/calendar';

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

/** События одного дня */
export function DayEvents({
  occurrences,
  people,
  onOpen,
}: DayEventsProps): ReactNode {
  if (occurrences.length === 0) {
    return (
      <p className={`${GROUP_ROWS} px-4 py-7 text-center text-dim`}>
        Ничего не записано
      </p>
    );
  }

  return (
    <ul className={GROUP_ROWS}>
      {occurrences.map((occurrence) => (
        <li key={`${occurrence.event.id}:${occurrence.seriesDay}`}>
          <EventRow occurrence={occurrence} people={people} onOpen={onOpen} />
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
      <DayEvents {...props} />
    </section>
  );
}
