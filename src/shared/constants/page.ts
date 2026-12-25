import { cn } from '../utils/cn';

/** Крошка активна только на своей странице, а не на вложенных */
export const EXACT_ACTIVE_OPTIONS = { exact: true } as const;

/** Сгруппированный список: одна подложка */
export const GROUP =
  'overflow-hidden rounded-xl bg-panel ring-1 ring-border/70 dark:ring-border/40';

/** Сгруппированный список: одна подложка, строки через тонкие разделители */
export const GROUP_ROWS = cn(
  GROUP,
  'divide-y divide-border/70 dark:divide-border/50'
);

/** Разделитель сведений в строке: точка посередине */
export const FACTS_SEPARATOR = ' \u00B7 ';

/**
 * Текст, сразу за которым стоит значок TITLE_ICON: место под него - часть последнего слова,
 * поэтому перенестись на новую строку они могут только вместе
 */
export const TITLE_WITH_ICON = 'pr-9';

/** Значок после текста TITLE_WITH_ICON: стоит на оставленном месте и своей ширины не занимает */
export const TITLE_ICON = '-ml-8 inline-flex size-8 shrink-0';

/** Строка списка песен, видео или задач: на телефоне ход работы - под названием, а не справа */
export const MATERIAL_ROW = cn(
  'flex min-w-0 items-center gap-3 px-4 py-3 transition-colors lg:py-2.5',
  'max-sm:flex-wrap max-sm:gap-y-1.5'
);

/** Название в такой строке: на телефоне и планшете до двух строк, в таблице - одна */
export const MATERIAL_ROW_TITLE =
  'line-clamp-2 font-medium break-words lg:block lg:truncate';

/** Ход работы в такой строке; на телефоне начинается под названием (обложка 44px и отступ) */
export const MATERIAL_ROW_PROGRESS = cn(
  'flex shrink-0 flex-col items-end gap-1 lg:w-auto lg:flex-row lg:items-center lg:gap-2',
  'max-sm:order-1 max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:gap-2 max-sm:pl-14',
  // этапов нет: в таблице клетка остаётся, в строке лишнего отступа нет
  'max-lg:empty:hidden'
);
