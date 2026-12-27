import type { Point } from '../types/layout';

/** По этому атрибуту движение находит проекты и группы */
export const LAYOUT_ID_ATTRIBUTE = 'data-layout-id';

/** Сколько длится движение, мс */
export const MOTION_MS = 220;

/** Плавность движения: та же, что --ease-out-soft */
export const MOTION_EASING = 'cubic-bezier(0.2, 0, 0, 1)';

/** Метка своих анимаций: новая раскладка прерывает прежнее движение */
export const MOVE_ANIMATION_ID = 'layout-move';

/** Анимация выключена в системе */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Середина значка группы от угла её карточки, px */
export const GROUP_ICON_OFFSET_PX = 32;

/** До какого размера сжимается проект, который кладут в свёрнутую группу */
export const LANDED_IN_GROUP_SCALE = 0.3;

/** Сколько кадров ждать новую раскладку: правка применяется не в том же кадре */
export const LANDING_WAIT_FRAMES = 12;

/** Предел приземления, мс: проект не должен остаться скрытым */
export const LANDING_LIMIT_MS = 1000;

/** Соседи расступаются плавно */
export const SHIFT_CLASS_NAME =
  '**:data-layout-id:transition-transform **:data-layout-id:duration-200 **:data-layout-id:ease-out-soft motion-reduce:**:data-layout-id:transition-none';

/** Раздвигать нечего */
export const NO_SHIFTS: ReadonlyMap<string, Point> = new Map();
