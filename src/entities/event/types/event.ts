import type {
  EventsRepeatDaysOptions,
  EventsRepeatOptions,
  EventsResponse,
} from '@/shared/api';

/** Событие календаря; повторяющееся - одна запись на все дни */
export type CalendarEvent = Omit<
  EventsResponse<number[], string[]>,
  'reminders' | 'muted' | 'next_remind_at'
> & {
  /** Минуты до начала; в сохранённых на устройстве до обновления их нет */
  reminders?: number[] | null;
  /** Кто выключил себе напоминания об этом событии */
  muted?: string[];
};

export type EventRepeat = EventsRepeatOptions;

export type Weekday = EventsRepeatDaysOptions;

/** Поля события, которые задаёт человек; дни - "гггг-мм-дд" */
export interface EventFields {
  title: string;
  text: string;
  day: string;
  end_day: string;
  start_time: string;
  end_time: string;
  timezone: string;
  repeat: EventRepeat | '';
  repeat_days: Weekday[];
  repeat_until: string;
  everyone: boolean;
  participants: string[];
  reminders: number[];
}

export interface NewEvent extends EventFields {
  project: string;
  author: string;
}

/** Какие дни повторяющегося события изменить или удалить */
export enum ChangeScope {
  /** Только выбранный день */
  One = 'one',
  /** Выбранный день и все следующие */
  Next = 'next',
}
