import type { EventRepeat } from '@/entities/event';
import type { MenuOption } from '@/shared/types';

/** Самое длинное название */
export const TITLE_MAX_LENGTH = 300;

/** Самые длинные подробности */
export const TEXT_MAX_LENGTH = 10_000;

/** Время нового события */
export const DEFAULT_START_TIME = '19:00';

/** Сколько минут длится новое событие */
export const DEFAULT_DURATION = 60;

/** Минут в сутках */
export const DAY_MINUTES = 24 * 60;

/** Варианты повтора */
export const REPEAT_OPTIONS: readonly MenuOption<EventRepeat | ''>[] = [
  { value: '', label: 'Не повторять' },
  { value: 'day', label: 'Каждый день' },
  { value: 'week', label: 'Каждую неделю' },
  { value: 'two_weeks', label: 'Раз в 2 недели' },
  { value: 'month', label: 'Каждый месяц' },
  { value: 'year', label: 'Каждый год' },
];

/**
 * Поле времени в строке свойства: без рамки, как у публикации
 *
 * На телефоне выбор открывается нажатием на само время, а значок часов закрывал бы минуты
 */
export const TIME_INPUT_CLASS_NAME =
  'h-9 border-0 bg-transparent px-2 shadow-none hover:bg-groove/40 focus-visible:bg-groove/40 focus-visible:ring-0 max-md:w-18 max-md:px-1.5 max-md:[&::-webkit-calendar-picker-indicator]:hidden md:w-26 dark:bg-transparent';
