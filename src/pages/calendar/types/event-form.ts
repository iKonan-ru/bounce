import type { ChangeEvent, FormEvent } from 'react';
import type {
  ChangeScope,
  EventRepeat,
  Occurrence,
  Weekday,
} from '@/entities/event';

/** Форма события */
export interface EventDraft {
  title: string;
  text: string;
  isAllDay: boolean;
  day: string;
  endDay: string;
  startTime: string;
  endTime: string;
  /** Сколько минут длится: сдвинули начало - конец сдвигается следом */
  duration: number;
  timezone: string;
  repeat: EventRepeat | '';
  /** Дни недели и день события, при котором их выбрали */
  weekdays: Weekday[];
  weekdaysDay: string;
  until: string;
  isEveryone: boolean;
  participants: string[];
}

/** Пропсы формы: новое событие в этот день или правка существующего */
export interface EventFormDialogProps {
  projectId: string;
  day: string;
  occurrence?: Occurrence;
  onClose: () => void;
  onSaved: (day: string) => void;
}

/** Состояние и действия формы */
export interface UseEventFormResult {
  draft: EventDraft;
  isEditing: boolean;
  weekdays: Weekday[];
  hasWeekdays: boolean;
  isOvernight: boolean;
  isSameTime: boolean;
  /** Пояс события, если он не такой, как на устройстве */
  timezoneLabel: string;
  isPending: boolean;
  isSubmitDisabled: boolean;
  isChoosingScope: boolean;
  isRepeatChanged: boolean;
  onTitleChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onTextChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onAllDayChange: (isAllDay: boolean) => void;
  onDayChange: (value: string) => void;
  onEndDayChange: (value: string) => void;
  onStartTimeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onEndTimeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRepeatChange: (repeat: EventRepeat | '') => void;
  onWeekdayToggle: (weekday: Weekday) => void;
  onUntilChange: (value: string) => void;
  onEveryoneSelect: () => void;
  onPersonToggle: (userId: string) => void;
  onSubmit: (event: FormEvent) => void;
  onScopeSelect: (scope: ChangeScope) => void;
  onScopeClose: () => void;
}

/** Пропсы кнопки дня недели */
export interface WeekdayButtonProps {
  weekday: Weekday;
  isChosen: boolean;
  onToggle: (weekday: Weekday) => void;
}

/** Пропсы выбора участников */
export interface EventPeoplePickerProps {
  projectId: string;
  isEveryone: boolean;
  value: readonly string[];
  disabled: boolean;
  onEveryoneSelect: () => void;
  onPersonToggle: (userId: string) => void;
}

/** Пропсы пункта в выборе участников */
export interface PeopleOptionProps {
  label: string;
  isChosen: boolean;
  onSelect: () => void;
}
