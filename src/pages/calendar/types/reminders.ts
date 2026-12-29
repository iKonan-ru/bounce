import type { ChangeEvent, KeyboardEvent } from 'react';
import type { User } from '@/entities/user';

/** Единица своего напоминания */
export enum ReminderUnit {
  /** До 60 минут */
  Minutes = 'minutes',
  /** До 60 часов */
  Hours = 'hours',
  /** До 60 дней */
  Days = 'days',
  /** До 60 недель */
  Weeks = 'weeks',
}

/** Пропсы напоминаний в форме события */
export interface RemindersFieldProps {
  value: readonly number[];
  isAllDay: boolean;
  disabled: boolean;
  onChange: (reminders: number[]) => void;
}

/** Состояние и действия напоминаний в форме */
export interface UseRemindersFieldResult {
  /** Готовые варианты, которых в событии ещё нет */
  options: readonly number[];
  canAdd: boolean;
  onAdd: (minutes: number) => void;
  onRemove: (minutes: number) => void;
  /** Открыт ли ввод своего напоминания */
  isOwn: boolean;
  onOwnOpen: () => void;
  count: string;
  unit: ReminderUnit;
  time: string;
  isOwnValid: boolean;
  onCountChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onUnitChange: (unit: ReminderUnit) => void;
  onTimeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onOwnKeyDown: (event: KeyboardEvent) => void;
  onOwnAdd: () => void;
}

/** Пропсы предупреждения: до кого уведомления не дойдут */
export interface UnreachableNoteProps {
  projectId: string;
  isEveryone: boolean;
  participants: readonly string[];
}

/** Участники события без уведомлений */
export type UseUnreachableResult = User[];
