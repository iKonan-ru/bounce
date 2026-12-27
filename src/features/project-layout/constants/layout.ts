import { cn } from '@/shared/utils';

/** Предел длины названия группы */
export const GROUP_NAME_MAX_LENGTH = 60;

/** Id области переноса целиком */
export const DRAG_ROOT_ID = 'root';

/** Начало id раскрытого содержимого группы */
export const GROUP_CONTENT_PREFIX = 'content:';

/** Насколько можно выйти за край области, чтобы место ещё нашлось, px */
export const ROOT_MARGIN_PX = 80;

/** Доля группы у каждого края: здесь место рядом с группой, а не внутри */
export const GROUP_EDGE = 0.25;

/** Середина элемента: до неё - место перед ним, дальше - после */
export const MIDDLE = 0.5;

/** Отметка места поверх схваченной копии (z-index копии - DRAG_OVERLAY_Z_INDEX) */
const MARK_CLASS_NAME =
  'relative after:pointer-events-none after:absolute after:z-70';

/** Общий вид линии, которая показывает место */
const LINE_CLASS_NAME = cn(
  MARK_CLASS_NAME,
  'after:rounded-full after:bg-led-cyan'
);

/** Линия между карточками в ряду */
export const ROW_LINE_CLASS_NAME = cn(
  LINE_CLASS_NAME,
  'after:inset-y-0 after:w-[3px]'
);

/** Линия между строками */
export const COLUMN_LINE_CLASS_NAME = cn(
  LINE_CLASS_NAME,
  'after:inset-x-0 after:h-[3px]'
);

/** Группа, в которую перейдёт проект */
export const TARGET_CLASS_NAME = cn(
  MARK_CLASS_NAME,
  'after:inset-0 after:rounded-xl after:ring-2 after:ring-led-cyan'
);
