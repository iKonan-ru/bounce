import { MINUTE_MS } from '@/shared/constants';
import { getDayKey, getIsoDayKey } from '@/shared/utils';
import type { CalendarEvent } from '../types/event';
import type { LocalTime, Occurrence } from '../types/occurrence';
import { addDays, getDaysBetween } from './days';
import { getSeries, getSeriesDays } from './recurrence';

/** Часовой пояс устройства */
export function getDeviceTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** На сколько миллисекунд часы пояса впереди UTC в этот момент */
function getZoneOffset(moment: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(moment));
  const get = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  const wall = Date.parse(
    `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}Z`
  );

  return wall - Math.floor(moment / MINUTE_MS) * MINUTE_MS;
}

/** Время по часам события - по часам устройства */
function convertToDeviceTime(
  { day, time }: LocalTime,
  timezone: string
): LocalTime {
  const wall = Date.parse(`${day}T${time}Z`);
  // второй шаг нужен рядом с переводом часов: смещение могло смениться
  const guess = wall - getZoneOffset(wall, timezone);
  const date = new Date(wall - getZoneOffset(guess, timezone));
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return { day: getDayKey(date), time: `${hours}:${minutes}` };
}

/** Событие в один из его дней, по часам устройства */
function createOccurrence(
  event: CalendarEvent,
  seriesDay: string,
  deviceTimezone: string
): Occurrence {
  const { start_time: startTime, end_time: endTime, timezone } = event;

  if (!startTime) {
    const endDay = getIsoDayKey(event.end_day);
    const length = endDay ? getDaysBetween(getIsoDayKey(event.day), endDay) : 0;

    return {
      event,
      seriesDay,
      day: seriesDay,
      endDay: addDays(seriesDay, length),
      startTime: '',
      endTime: '',
      isOvernight: false,
    };
  }

  let start: LocalTime = { day: seriesDay, time: startTime };
  let end: LocalTime = {
    day: endTime > startTime ? seriesDay : addDays(seriesDay, 1),
    time: endTime,
  };

  if (timezone !== deviceTimezone) {
    start = convertToDeviceTime(start, timezone);
    end = convertToDeviceTime(end, timezone);
  }

  return {
    event,
    seriesDay,
    // событие за полночь стоит в том дне, когда начинается
    day: start.day,
    endDay: start.day,
    startTime: start.time,
    endTime: end.time,
    isOvernight: end.day > start.day,
  };
}

/** Событие в этот день его расписания; такого дня уже нет - ничего */
export function getOccurrence(
  event: CalendarEvent,
  seriesDay: string
): Occurrence | undefined {
  const days = getSeriesDays(getSeries(event), seriesDay, seriesDay);

  return days.length > 0
    ? createOccurrence(event, seriesDay, getDeviceTimezone())
    : undefined;
}

/** Сначала на весь день, потом по времени */
function compareOccurrences(first: Occurrence, second: Occurrence): number {
  return (
    first.startTime.localeCompare(second.startTime) ||
    first.event.title.localeCompare(second.event.title)
  );
}

/** События по дням устройства с from по to; длинное стоит в каждом своём дне */
export function getOccurrencesByDay(
  events: readonly CalendarEvent[],
  from: string,
  to: string
): Map<string, Occurrence[]> {
  const deviceTimezone = getDeviceTimezone();
  const byDay = new Map<string, Occurrence[]>();
  for (const event of events) {
    const endDay = getIsoDayKey(event.end_day);
    const length = endDay ? getDaysBetween(getIsoDayKey(event.day), endDay) : 0;
    // день запаса: в поясе устройства событие может сдвинуться на соседний
    const seriesDays = getSeriesDays(
      getSeries(event),
      addDays(from, -length - 1),
      addDays(to, 1)
    );
    for (const seriesDay of seriesDays) {
      const occurrence = createOccurrence(event, seriesDay, deviceTimezone);
      for (
        let day = occurrence.day < from ? from : occurrence.day;
        day <= occurrence.endDay && day <= to;
        day = addDays(day, 1)
      ) {
        byDay.set(day, [...(byDay.get(day) ?? []), occurrence]);
      }
    }
  }
  for (const occurrences of byDay.values()) {
    occurrences.sort(compareOccurrences);
  }

  return byDay;
}
