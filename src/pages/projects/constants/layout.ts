import { cn } from '@/shared/utils';

/** Предел длины названия группы */
export const GROUP_NAME_MAX_LENGTH = 60;

/** Свёрнутые группы страницы проектов на этом устройстве */
export const PAGE_GROUPS_KEY = 'bounce.projects.closed-groups';

/** Значение "Без группы" в меню проекта */
export const NO_GROUP = '';

/** Задержка нажатия перед перестановкой: прокрутка пальцем не хватает строку */
export const ORDER_PRESS_DELAY_MS = 150;

/** Сетка карточек проектов */
export const PROJECT_GRID_CLASS_NAME = cn(
  'grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3'
);
