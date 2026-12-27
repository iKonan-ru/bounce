import {
  GROUP_ICON_OFFSET_PX,
  LANDED_IN_GROUP_SCALE,
  LAYOUT_ID_ATTRIBUTE,
  MOTION_MS,
  MOTION_EASING,
  MOVE_ANIMATION_ID,
  REDUCED_MOTION_QUERY,
} from '../constants/motion';
import type { Landing, Point } from '../types/layout';

/** Настройки движения; кто выключил анимацию в системе - видит всё сразу */
function getTiming(): KeyframeAnimationOptions {
  const isReduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;

  return {
    duration: isReduced ? 0 : MOTION_MS,
    easing: MOTION_EASING,
    fill: 'forwards',
  };
}

/** Проекты и группы области */
function getElements(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(`[${LAYOUT_ID_ATTRIBUTE}]`)];
}

/** Id проекта или группы */
function getLayoutId(element: HTMLElement): string {
  return element.getAttribute(LAYOUT_ID_ATTRIBUTE) ?? '';
}

/** Где сейчас видны проекты и группы */
export function readPositions(root: HTMLElement): Map<string, Point> {
  return new Map(
    getElements(root).map((element) => {
      const { left, top } = element.getBoundingClientRect();

      return [getLayoutId(element), { x: left, y: top }];
    })
  );
}

/** Плавно привести проекты и группы с прежних мест на новые; появившиеся проявляются */
export function playMoves(
  root: HTMLElement,
  before: ReadonlyMap<string, Point>
): void {
  const elements = getElements(root);
  // прежнее движение и переход, с которым расступались соседи: места нужны без них
  for (const animation of elements.flatMap((element) =>
    element.getAnimations()
  )) {
    const isShift =
      animation instanceof CSSTransition &&
      animation.transitionProperty === 'transform';

    if (isShift || animation.id === MOVE_ANIMATION_ID) {
      animation.cancel();
    }
  }

  const after = readPositions(root);
  const getShift = (element: HTMLElement | null | undefined): Point => {
    const id = element ? getLayoutId(element) : '';
    const from = before.get(id);
    const to = after.get(id);

    return from && to ? { x: from.x - to.x, y: from.y - to.y } : { x: 0, y: 0 };
  };
  const timing: KeyframeAnimationOptions = {
    ...getTiming(),
    fill: 'none',
    id: MOVE_ANIMATION_ID,
  };
  for (const element of elements) {
    if (!before.has(getLayoutId(element))) {
      element.animate({ opacity: [0, 1] }, timing);
      continue;
    }

    // проекты раскрытой группы уже едут вместе с ней
    const parent = element.parentElement?.closest<HTMLElement>(
      `[${LAYOUT_ID_ATTRIBUTE}]`
    );
    const own = getShift(element);
    const inherited = getShift(parent);
    const x = own.x - inherited.x;
    const y = own.y - inherited.y;

    if (Math.hypot(x, y) >= 1) {
      element.animate(
        { transform: [`translate(${x}px, ${y}px)`, 'none'] },
        timing
      );
    }
  }
}

/** Место элемента после всех движений: без сдвигов его самого и группы вокруг */
function getRestingBounds(element: HTMLElement): DOMRect {
  const bounds = element.getBoundingClientRect();
  let current: HTMLElement | null | undefined = element;
  while (current) {
    const { m41, m42 } = new DOMMatrix(getComputedStyle(current).transform);
    bounds.x -= m41;
    bounds.y -= m42;
    current = current.parentElement?.closest<HTMLElement>(
      `[${LAYOUT_ID_ATTRIBUTE}]`
    );
  }

  return bounds;
}

/** Схваченная копия летит на своё место, а в свёрнутую группу - уменьшается и тает на её значке */
export async function playLanding(
  root: HTMLElement,
  { id, groupId }: Pick<Landing, 'id' | 'groupId'>,
  overlay: HTMLElement
): Promise<void> {
  const find = (layoutId: string): HTMLElement | undefined =>
    getElements(root).find((element) => getLayoutId(element) === layoutId);
  const item = find(id);
  const copy = overlay.firstElementChild;
  const [card, label] = copy?.children ?? [];

  if (!item || !copy || !card) {
    return;
  }

  // свёрнутое содержимое группы - inert (shared/ui/collapse.tsx)
  const isHidden = groupId !== null && item.closest('[inert]') !== null;
  const target = (isHidden && find(groupId)) || item;
  const isIntoGroup = target !== item;
  const from = copy.getBoundingClientRect();
  const to = getRestingBounds(target);
  const x = isIntoGroup
    ? to.x + GROUP_ICON_OFFSET_PX - (from.x + from.width / 2)
    : to.x - from.x;
  const y = isIntoGroup
    ? to.y + GROUP_ICON_OFFSET_PX - (from.y + from.height / 2)
    : to.y - from.y;
  const timing = getTiming();
  const { transform } = getComputedStyle(overlay);
  label?.animate({ opacity: 0 }, { ...timing, duration: 0 });
  card.animate(
    isIntoGroup
      ? { transform: `scale(${LANDED_IN_GROUP_SCALE})`, opacity: 0 }
      : { transform: 'none' },
    timing
  );

  if (!isIntoGroup) {
    copy.animate({ width: `${to.width}px` }, timing);
  }

  await overlay.animate(
    {
      transform: [
        transform,
        new DOMMatrix(transform === 'none' ? '' : transform)
          .translate(x, y)
          .toString(),
      ],
    },
    timing
  ).finished;
}
