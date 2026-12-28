import type { ChangeScope, Occurrence } from '@/entities/event';
import type { User } from '@/entities/user';

/** Вид календаря */
export enum CalendarView {
  /** Сетка месяца */
  Month = 'month',
  /** Ближайшие события */
  List = 'list',
}

/** Открытое окно */
export type CalendarDialog =
  | { kind: 'day'; day: string }
  | { kind: 'event'; eventId: string; seriesDay: string }
  | { kind: 'create'; day: string }
  // событие - как в момент открытия: чужая правка не должна стирать набранное
  | { kind: 'edit'; occurrence: Occurrence };

export type OccurrencesByDay = ReadonlyMap<string, readonly Occurrence[]>;

/** Состояние и действия страницы */
export interface UseCalendarPageResult {
  projectId: string;
  isEnabled: boolean;
  isLoading: boolean;
  /** Событий на устройстве ещё нет, а загрузить их не удалось */
  isUnavailable: boolean;
  isError: boolean;
  isOnline: boolean;
  isPhone: boolean;
  canWork: boolean;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  /** Первый день показанного месяца */
  month: string;
  /** Выбранный на телефоне день: его события под месяцем */
  selectedDay: string;
  today: string;
  canGoToday: boolean;
  onTodayClick: () => void;
  onMonthShift: (count: number) => void;
  onDayClick: (day: string) => void;
  monthDays: string[];
  byDay: OccurrencesByDay;
  /** Дни списка: сегодня и дни с событиями */
  upcomingDays: string[];
  hasUpcoming: boolean;
  hasMoreDays: boolean;
  onMoreClick: () => void;
  people: ReadonlyMap<string, User>;
  dialog: CalendarDialog | null;
  /** Событие открытого окна; его уже нет - пусто */
  opened: Occurrence | undefined;
  onOpen: (occurrence: Occurrence) => void;
  onCreateClick: () => void;
  onCreateOn: (day: string) => void;
  onEdit: (occurrence: Occurrence) => void;
  onClose: () => void;
  onSaved: (day: string) => void;
}

/** Пропсы строки над календарём */
export interface CalendarToolbarProps extends Pick<
  UseCalendarPageResult,
  | 'view'
  | 'onViewChange'
  | 'month'
  | 'canGoToday'
  | 'onTodayClick'
  | 'onMonthShift'
> {}

/** Пропсы сетки месяца */
export interface MonthGridProps extends Pick<
  UseCalendarPageResult,
  | 'month'
  | 'monthDays'
  | 'byDay'
  | 'today'
  | 'selectedDay'
  | 'isPhone'
  | 'onDayClick'
  | 'onOpen'
> {}

/** Пропсы дня в сетке */
export interface MonthDayProps extends Pick<
  MonthGridProps,
  'onDayClick' | 'onOpen'
> {
  day: string;
  occurrences: readonly Occurrence[];
  isToday: boolean;
  /** День соседнего месяца */
  isOutside: boolean;
}

/** Пропсы дня в сетке на телефоне */
export interface PhoneMonthDayProps extends Omit<MonthDayProps, 'onOpen'> {
  isSelected: boolean;
}

/** Пропсы событий одного дня */
export interface DayEventsProps extends Pick<
  UseCalendarPageResult,
  'people' | 'onOpen'
> {
  occurrences: readonly Occurrence[];
}

/** Пропсы дня с заголовком */
export interface DaySectionProps extends DayEventsProps {
  day: string;
}

/** Пропсы строки события */
export interface EventRowProps extends Pick<
  DayEventsProps,
  'people' | 'onOpen'
> {
  occurrence: Occurrence;
}

/** Пропсы окна дня */
export interface DayDialogProps extends DaySectionProps {
  canWork: boolean;
  onCreate: (day: string) => void;
  onClose: () => void;
}

/** Пропсы окна события */
export interface EventDialogProps {
  projectId: string;
  occurrence: Occurrence;
  canWork: boolean;
  onEdit: (occurrence: Occurrence) => void;
  onClose: () => void;
}

/** Состояние и действия окна события */
export interface UseEventDialogResult {
  /** Все в проекте или выбранные люди */
  participants: User[];
  participantsLabel: string;
  isDeleting: boolean;
  isConfirming: boolean;
  setIsConfirming: (isConfirming: boolean) => void;
  onDeleteClick: () => void;
  onDeleteConfirm: () => void;
  onScopeSelect: (scope: ChangeScope) => void;
}

/** Пропсы выбора дней повторяющегося события */
export interface ScopeDialogProps {
  title: string;
  /** День, на котором открыли событие */
  day: string;
  /** Поменяли сам повтор: у одного дня его нет */
  isOnlyNext?: boolean;
  isBusy: boolean;
  onSelect: (scope: ChangeScope) => void;
  onClose: () => void;
}
