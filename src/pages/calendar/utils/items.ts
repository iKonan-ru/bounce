import type { CalendarEvent, Occurrence } from '@/entities/event';
import type { CalendarItem } from '../types/calendar';
import type { Deadline } from '../types/deadline';

/** Ключ записи в списке дня */
export function getItemKey(item: CalendarItem): string {
  return item.kind === 'event'
    ? `${item.occurrence.event.id}:${item.occurrence.seriesDay}`
    : item.deadline.id;
}

/** Событие с участием человека: он среди участников или зовут всех */
export function checkIsParticipant(
  event: Pick<CalendarEvent, 'everyone' | 'participants'>,
  userId: string
): boolean {
  return event.everyone || event.participants.includes(userId);
}

/** Записи по дням с from по to: сначала события, потом сроки */
export function getItemsByDay(
  occurrences: ReadonlyMap<string, readonly Occurrence[]>,
  deadlines: readonly Deadline[],
  from: string,
  to: string
): Map<string, CalendarItem[]> {
  const byDay = new Map<string, CalendarItem[]>();
  for (const [day, list] of occurrences) {
    byDay.set(
      day,
      list.map((occurrence) => ({ kind: 'event', occurrence }))
    );
  }
  for (const deadline of deadlines) {
    if (deadline.day >= from && deadline.day <= to) {
      const items = byDay.get(deadline.day) ?? [];
      items.push({ kind: 'deadline', deadline });
      byDay.set(deadline.day, items);
    }
  }

  return byDay;
}
