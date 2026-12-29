import type { EventFields, Occurrence, Weekday } from '@/entities/event';
import {
  addDays,
  getDaysBetween,
  getDeviceTimezone,
  getEventReminders,
  getWeekday,
  WEEKDAYS,
} from '@/entities/event';
import { getIsoDayKey } from '@/shared/utils';
import {
  DAY_MINUTES,
  DEFAULT_DURATION,
  DEFAULT_START_TIME,
} from '../constants/event-form';
import {
  DEFAULT_ALL_DAY_REMINDER,
  DEFAULT_TIMED_REMINDER,
} from '../constants/reminders';
import type { EventDraft } from '../types/event-form';

/** Минуты от начала суток */
export function getMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);

  return hours * 60 + minutes;
}

/** Время через столько минут, по кругу суток */
export function addMinutes(time: string, count: number): string {
  const total = (getMinutes(time) + count) % DAY_MINUTES;
  const hours = String(Math.floor(total / 60)).padStart(2, '0');

  return `${hours}:${String(total % 60).padStart(2, '0')}`;
}

/** Сколько минут от начала до конца; конец раньше начала - уже на следующий день */
export function getDuration(start: string, end: string): number {
  return (getMinutes(end) - getMinutes(start) + DAY_MINUTES) % DAY_MINUTES;
}

/** Пустая форма на этот день */
export function createDraft(day: string): EventDraft {
  return {
    title: '',
    text: '',
    isAllDay: false,
    day,
    endDay: day,
    startTime: DEFAULT_START_TIME,
    endTime: addMinutes(DEFAULT_START_TIME, DEFAULT_DURATION),
    duration: DEFAULT_DURATION,
    timezone: getDeviceTimezone(),
    repeat: '',
    weekdays: [getWeekday(day)],
    weekdaysDay: day,
    until: '',
    isEveryone: true,
    participants: [],
    reminders: [DEFAULT_TIMED_REMINDER],
  };
}

/** Форма события, открытого в один из его дней */
export function getEventDraft({ event, seriesDay }: Occurrence): EventDraft {
  const empty = createDraft(seriesDay);
  const endDay = getIsoDayKey(event.end_day);
  const length = endDay ? getDaysBetween(getIsoDayKey(event.day), endDay) : 0;
  const time = event.start_time
    ? {
        startTime: event.start_time,
        endTime: event.end_time,
        duration: getDuration(event.start_time, event.end_time),
      }
    : {};

  return {
    ...empty,
    ...time,
    title: event.title,
    text: event.text,
    isAllDay: !event.start_time,
    endDay: addDays(seriesDay, length),
    timezone: event.timezone,
    repeat: event.repeat,
    weekdays: event.repeat_days.length > 0 ? event.repeat_days : empty.weekdays,
    until: getIsoDayKey(event.repeat_until),
    isEveryone: event.everyone,
    participants: event.participants,
    reminders: getEventReminders(event),
  };
}

/**
 * Дни недели для дня в форме: событие перенесли со вторника на среду - и в повторе вместо вторника
 * среда
 */
export function getDraftWeekdays({
  weekdays,
  weekdaysDay,
  day,
}: Pick<EventDraft, 'weekdays' | 'weekdaysDay' | 'day'>): Weekday[] {
  const previous = getWeekday(weekdaysDay);
  const current = getWeekday(day);

  return WEEKDAYS.filter(
    (weekday) =>
      (weekday === current && weekdays.includes(previous)) ||
      (weekday !== previous && weekdays.includes(weekday))
  );
}

/** Повтор по дням недели */
export function checkHasWeekdays({
  repeat,
}: Pick<EventDraft, 'repeat'>): boolean {
  return repeat === 'week' || repeat === 'two_weeks';
}

/**
 * Напоминания при переключении "Весь день": "за час" и "накануне в 19:00" друг другу не подходят
 *
 * Вернули как было - прежние; напоминаний не было - не появляются
 */
export function getSwitchedReminders(
  initial: EventDraft,
  draft: EventDraft,
  isAllDay: boolean
): number[] {
  if (draft.reminders.length === 0) {
    return [];
  }

  if (isAllDay === initial.isAllDay && initial.reminders.length > 0) {
    return initial.reminders;
  }

  return [isAllDay ? DEFAULT_ALL_DAY_REMINDER : DEFAULT_TIMED_REMINDER];
}

/** Поля события из формы */
export function getDraftFields(draft: EventDraft): EventFields {
  const { isAllDay, day, endDay, repeat, isEveryone } = draft;

  return {
    title: draft.title.trim(),
    text: draft.text.trim(),
    day,
    end_day: isAllDay && endDay > day ? endDay : '',
    start_time: isAllDay ? '' : draft.startTime,
    end_time: isAllDay ? '' : draft.endTime,
    timezone: draft.timezone,
    repeat,
    repeat_days: checkHasWeekdays(draft) ? getDraftWeekdays(draft) : [],
    repeat_until: repeat ? draft.until : '',
    everyone: isEveryone,
    participants: isEveryone ? [] : draft.participants,
    reminders: draft.reminders,
  };
}

/** Поменяли сам повтор, а не только день события */
export function checkIsRepeatChanged(
  initial: EventDraft,
  draft: EventDraft
): boolean {
  const moved = getDraftFields({ ...initial, day: draft.day });
  const fields = getDraftFields(draft);

  return (
    fields.repeat !== moved.repeat ||
    fields.repeat_until !== moved.repeat_until ||
    fields.repeat_days.join() !== moved.repeat_days.join()
  );
}
