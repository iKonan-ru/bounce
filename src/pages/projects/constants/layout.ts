/** Раскрытые группы страницы проектов на этом устройстве */
export const PAGE_GROUPS_KEY = 'bounce.projects.open-groups';

/** Значение "Без группы" в меню проекта */
export const NO_GROUP = '';

/** Сколько проектов группы видно на её значке */
export const GROUP_AVATARS_MAX = 4;

/** Склонение по числу проектов */
export const PROJECT_COUNT_RULES = new Intl.PluralRules('ru');

/** Слово "проект" по правилам Intl.PluralRules */
export const PROJECT_COUNT_WORDS: Partial<Record<Intl.LDMLPluralRule, string>> =
  { one: 'проект', few: 'проекта', many: 'проектов' };

/**
 * Сетка карточек проектов
 *
 * Расстояние между рядами - отступ самих карточек (CARD_PLACE_CLASS_NAME), а не gap: ряд со
 * свёрнутой группой должен занимать ровно ноль
 */
export const PROJECT_GRID_CLASS_NAME =
  '-mb-3 grid grid-cols-[minmax(0,1fr)] gap-x-3 sm:grid-cols-2 xl:grid-cols-3';

/** Место карточки в сетке */
export const CARD_PLACE_CLASS_NAME = 'pb-3';

/**
 * Общая сетка с группами
 *
 * Содержимое группы занимает ряд целиком сразу под её рядом: dense дополняет сам ряд
 * следующими карточками, и пустых мест не остаётся
 */
export const LAYOUT_GRID_CLASS_NAME = 'grid-flow-row-dense [--gap:0.75rem]';

/** Уголок от содержимого группы к её карточке; место карточки в ряду - из --index */
export const GROUP_NOTCH_CLASS_NAME =
  "[--columns:1] sm:[--columns:2] xl:[--columns:3] before:absolute before:bottom-full before:left-[calc((100%+var(--gap))/var(--columns)*mod(var(--index),var(--columns))+2rem)] before:h-2 before:w-4 before:bg-groove/50 before:[clip-path:polygon(50%_0,100%_100%,0_100%)] before:content-[''] dark:before:bg-black/25";
