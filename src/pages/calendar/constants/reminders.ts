import type { MenuOption } from '@/shared/types';
import { ReminderUnit } from '../types/reminders';

/** Напоминания на выбор: за сколько минут до начала */
export const TIMED_REMINDERS: readonly number[] = [
  0, 10, 30, 60, 120, 1440, 10_080,
];

/**
 * У события на весь день - за сколько минут до полуночи его первого дня
 *
 * В этот день в 9:00, накануне, за 2 дня и за неделю в 19:00
 */
export const ALL_DAY_REMINDERS: readonly number[] = [-540, 300, 1740, 8940];

/** У нового события: за час, а у события на весь день - накануне в 19:00 */
export const DEFAULT_TIMED_REMINDER = 60;

export const DEFAULT_ALL_DAY_REMINDER = 300;

/** Наибольшее своё число минут, часов, дней или недель */
export const OWN_COUNT_MAX = 60;

/** Своё напоминание сначала: за 3 часа, у события на весь день - за 3 дня в 19:00 */
export const DEFAULT_OWN_COUNT = '3';

export const DEFAULT_OWN_TIME = '19:00';

/** Сколько минут в единице */
export const UNIT_MINUTES: Record<ReminderUnit, number> = {
  [ReminderUnit.Minutes]: 1,
  [ReminderUnit.Hours]: 60,
  [ReminderUnit.Days]: 1440,
  [ReminderUnit.Weeks]: 10_080,
};

/** Единицы своего напоминания */
export const UNIT_OPTIONS: readonly MenuOption<ReminderUnit>[] = [
  { value: ReminderUnit.Minutes, label: 'минут' },
  { value: ReminderUnit.Hours, label: 'часов' },
  { value: ReminderUnit.Days, label: 'дней' },
  { value: ReminderUnit.Weeks, label: 'недель' },
];
