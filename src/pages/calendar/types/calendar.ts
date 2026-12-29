import type { ReactNode } from 'react';
import type { ChangeScope, Occurrence } from '@/entities/event';
import type { User } from '@/entities/user';
import type { Deadline } from './deadline';

/** Вид календаря */
export enum CalendarView {
  /** Сетка месяца */
  Month = 'month',
  /** Ближайшие события и сроки */
  List = 'list',
}

/** Открытое окно */
export type CalendarDialog =
  | { kind: 'day'; day: string }
  | { kind: 'event'; eventId: string; seriesDay: string }
  | { kind: 'create'; day: string }
  // событие - как в момент открытия: чужая правка не должна стирать набранное
  | { kind: 'edit'; occurrence: Occurrence };

/** Запись дня: событие или срок */
export type CalendarItem =
  | { kind: 'event'; occurrence: Occurrence }
  | { kind: 'deadline'; deadline: Deadline };

export type ItemsByDay = ReadonlyMap<string, readonly CalendarItem[]>;

/** Что показывать */
export interface CalendarFilter {
  hasEvents: boolean;
  /** Сроки дел и этапов, публикации и релизы */
  hasDeadlines: boolean;
  /** Только события с моим участием и сроки, назначенные мне */
  isMine: boolean;
}

/** Прокрутка к записям дня */
export interface DayJump {
  day: string;
}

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
  /** Предложить включить уведомления: мне есть о чём напоминать */
  hasReminders: boolean;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  filter: CalendarFilter;
  /** Что-то скрыто */
  isFiltered: boolean;
  onFilterChange: (filter: CalendarFilter) => void;
  /** Первый день показанного месяца */
  month: string;
  /** Выбранный на телефоне день; листание месяцев его не меняет */
  selectedDay: string;
  /** День, к записям которого прокрутить список месяца: новый объект на каждое нажатие */
  jump: DayJump | null;
  today: string;
  canGoToday: boolean;
  onTodayClick: () => void;
  onMonthShift: (count: number) => void;
  onDayClick: (day: string) => void;
  byDay: ItemsByDay;
  /** Дни списка: сегодня и дни с записями */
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
  | 'filter'
  | 'isFiltered'
  | 'onFilterChange'
  | 'month'
  | 'canGoToday'
  | 'onTodayClick'
  | 'onMonthShift'
> {}

/** Пропсы кнопки "Показывать" */
export interface ShowMenuProps extends Pick<
  UseCalendarPageResult,
  'filter' | 'isFiltered' | 'onFilterChange'
> {}

/** Пропсы пункта меню с галочкой */
export interface CheckOptionProps {
  label: string;
  isChosen: boolean;
  onSelect: () => void;
}

/** Пропсы ссылки на срок */
export interface DeadlineLinkProps {
  deadline: Deadline;
  projectId: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

/** Пропсы сетки месяца */
export interface MonthGridProps extends Pick<
  UseCalendarPageResult,
  | 'projectId'
  | 'month'
  | 'byDay'
  | 'today'
  | 'selectedDay'
  | 'isPhone'
  | 'onDayClick'
  | 'onOpen'
  | 'onMonthShift'
> {}

/** Пропсы дней одного месяца */
export interface MonthDaysProps extends Omit<MonthGridProps, 'onMonthShift'> {}

/** Пропсы дня в сетке */
export interface MonthDayProps extends Pick<
  MonthGridProps,
  'projectId' | 'onDayClick' | 'onOpen'
> {
  day: string;
  items: readonly CalendarItem[];
  isToday: boolean;
  /** День соседнего месяца */
  isOutside: boolean;
}

/** Пропсы дня в сетке на телефоне */
export interface PhoneMonthDayProps extends Omit<
  MonthDayProps,
  'projectId' | 'onOpen'
> {
  isSelected: boolean;
}

/** Пропсы записей одного дня */
export interface DayItemsProps extends Pick<
  UseCalendarPageResult,
  'projectId' | 'people' | 'onOpen'
> {
  items: readonly CalendarItem[];
}

/** Пропсы дня с заголовком */
export interface DaySectionProps extends DayItemsProps {
  day: string;
}

/** Пропсы строки события */
export interface EventRowProps extends Pick<
  DayItemsProps,
  'people' | 'onOpen'
> {
  occurrence: Occurrence;
}

/** Пропсы строки срока */
export interface DeadlineRowProps extends Pick<
  DayItemsProps,
  'projectId' | 'people'
> {
  deadline: Deadline;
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
  /** "За день, за час"; напоминаний нет - "Нет" */
  remindersLabel: string;
  hasReminders: boolean;
  /** Можно решить, напоминать ли мне: я участник, и напоминания есть */
  canMute: boolean;
  isReminded: boolean;
  isMuting: boolean;
  onRemindedChange: (isReminded: boolean) => void;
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
