import { useState } from 'react';
import { REMINDERS_MAX } from '@/entities/event';
import {
  ALL_DAY_REMINDERS,
  DEFAULT_OWN_COUNT,
  DEFAULT_OWN_TIME,
  OWN_COUNT_MAX,
  TIMED_REMINDERS,
  UNIT_MINUTES,
} from '../constants/reminders';
import type {
  RemindersFieldProps,
  UseRemindersFieldResult,
} from '../types/reminders';
import { ReminderUnit } from '../types/reminders';
import { getMinutes } from '../utils/event-draft';

/** Напоминания в форме: готовые варианты и своё */
export function useRemindersField({
  value,
  isAllDay,
  onChange,
}: Pick<
  RemindersFieldProps,
  'value' | 'isAllDay' | 'onChange'
>): UseRemindersFieldResult {
  const [isOwn, setIsOwn] = useState(false);
  const [count, setCount] = useState(DEFAULT_OWN_COUNT);
  const [unit, setUnit] = useState(ReminderUnit.Hours);
  const [time, setTime] = useState(DEFAULT_OWN_TIME);

  const amount = Number(count);
  const isOwnValid =
    Number.isInteger(amount) &&
    amount >= 1 &&
    amount <= OWN_COUNT_MAX &&
    (!isAllDay || Boolean(time));

  const onAdd = (minutes: number): void => {
    // сначала самое раннее, как и на сервере
    onChange(
      [...new Set([...value, minutes])].sort((first, second) => second - first)
    );
  };
  const onOwnAdd = (): void => {
    if (!isOwnValid) {
      return;
    }

    onAdd(
      isAllDay
        ? amount * UNIT_MINUTES[ReminderUnit.Days] - getMinutes(time)
        : amount * UNIT_MINUTES[unit]
    );
    setIsOwn(false);
  };

  return {
    options: (isAllDay ? ALL_DAY_REMINDERS : TIMED_REMINDERS).filter(
      (minutes) => !value.includes(minutes)
    ),
    canAdd: value.length < REMINDERS_MAX,
    onAdd,
    onRemove: (minutes) => onChange(value.filter((item) => item !== minutes)),
    isOwn,
    onOwnOpen: () => setIsOwn(true),
    count,
    unit,
    time,
    isOwnValid,
    onCountChange: (event) => setCount(event.target.value),
    onUnitChange: setUnit,
    onTimeChange: (event) => setTime(event.target.value),
    onOwnKeyDown: (event) => {
      // Enter здесь добавляет напоминание, а не сохраняет событие
      if (event.key === 'Enter') {
        event.preventDefault();
        onOwnAdd();
      }
    },
    onOwnAdd,
  };
}
