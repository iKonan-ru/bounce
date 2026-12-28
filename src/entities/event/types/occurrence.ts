import type { CalendarEvent, EventRepeat, Weekday } from './event';

/** Повтор события: дни - "гггг-мм-дд", пустой until - без конца */
export interface Series {
  day: string;
  repeat: EventRepeat | '';
  days: readonly Weekday[];
  until: string;
  skipped: readonly string[];
}

/** Событие в один из своих дней */
export interface Occurrence {
  event: CalendarEvent;
  /** День по расписанию события: по нему меняют и удаляют */
  seriesDay: string;
  /** Первый и последний день по часам устройства */
  day: string;
  endDay: string;
  /** Время по часам устройства; у события на весь день - пусто */
  startTime: string;
  endTime: string;
  /** Заканчивается на следующий день */
  isOvernight: boolean;
}

/** День и время по часам */
export interface LocalTime {
  day: string;
  time: string;
}
