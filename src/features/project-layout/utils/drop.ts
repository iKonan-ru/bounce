import type { ArrangedProjects, LayoutEdit } from '@/entities/project';
import { moveToGroup, setOrder } from '@/entities/project';
import {
  DRAG_ROOT_ID,
  GROUP_CONTENT_PREFIX,
  GROUP_EDGE,
  MIDDLE,
  ROOT_MARGIN_PX,
} from '../constants/layout';
import type {
  Bounds,
  Drop,
  DropPlace,
  DropSearch,
  OrderedList,
  Point,
} from '../types/layout';
import { DragAxis, DropSide } from '../types/layout';

/** Id элемента */
function getId({ id }: { id: string }): string {
  return id;
}

/** Общий список и списки групп */
function getLists({ pinned, items }: ArrangedProjects): OrderedList[] {
  return [
    { groupId: null, pinned: pinned.map(getId), rest: items.map(getId) },
    ...items
      .flatMap((item) => item.group ?? [])
      .map((group) => ({
        groupId: group.id,
        pinned: group.pinned.map(getId),
        rest: group.projects.map(getId),
      })),
  ];
}

/** Все id списка по порядку на экране */
function getIds({ pinned, rest }: OrderedList): string[] {
  return [...pinned, ...rest];
}

/** Расстояние от точки до границ; внутри - 0 */
function getDistance({ x, y }: Point, bounds: Bounds): number {
  const horizontal = Math.max(bounds.left - x, 0, x - bounds.right);
  const vertical = Math.max(bounds.top - y, 0, y - bounds.bottom);

  return Math.hypot(horizontal, vertical);
}

/** Ближайший к точке из ids; ни одного на экране - undefined */
function findNearest(
  ids: readonly string[],
  { boundsById, pointer }: DropSearch
): string | undefined {
  let nearestId: string | undefined;
  let nearestDistance = Infinity;
  for (const id of ids) {
    const bounds = boundsById.get(id);
    const distance = bounds ? getDistance(pointer, bounds) : Infinity;

    if (distance < nearestDistance) {
      nearestId = id;
      nearestDistance = distance;
    }
  }

  return nearestId;
}

/** Какая доля элемента осталась до указателя: 0 - начало, 1 - конец */
function getFraction(
  bounds: Bounds,
  { pointer, axis }: Pick<DropSearch, 'pointer' | 'axis'>
): number {
  return axis === DragAxis.Row
    ? (pointer.x - bounds.left) / (bounds.right - bounds.left)
    : (pointer.y - bounds.top) / (bounds.bottom - bounds.top);
}

/** Сторона группы под указателем: у краёв - рядом, посередине - внутрь */
function getGroupSide(
  groupId: string,
  bounds: Bounds,
  search: DropSearch
): DropSide {
  const fraction = getFraction(bounds, search);
  // раскрытая группа в списке продолжается содержимым: сразу под её строкой - ещё она сама
  const isContinued =
    search.axis === DragAxis.Column &&
    search.boundsById.has(GROUP_CONTENT_PREFIX + groupId);

  if (fraction < GROUP_EDGE) {
    return DropSide.Before;
  }

  const isInside = getDistance(search.pointer, bounds) === 0;

  if (isContinued || (isInside && fraction <= 1 - GROUP_EDGE)) {
    return DropSide.Into;
  }

  return fraction < MIDDLE ? DropSide.Before : DropSide.After;
}

/** Место под указателем, как его видно на экране */
function findPlace(
  lists: readonly OrderedList[],
  search: DropSearch
): DropPlace | null {
  const { activeId, boundsById, pointer, axis } = search;
  const root = boundsById.get(DRAG_ROOT_ID);

  if (!root || getDistance(pointer, root) > ROOT_MARGIN_PX) {
    return null;
  }

  const groupIds = lists.flatMap(({ groupId }) => groupId ?? []);
  const isGroupActive = groupIds.includes(activeId);
  const hovered = lists.find(({ groupId }) => {
    const bounds = groupId && boundsById.get(GROUP_CONTENT_PREFIX + groupId);

    return bounds && getDistance(pointer, bounds) === 0;
  });

  if (hovered?.groupId && isGroupActive) {
    return { id: hovered.groupId, side: DropSide.After };
  }

  const list = hovered ?? lists.find(({ groupId }) => groupId === null);
  const ids = list ? getIds(list) : [];
  const contentIds =
    !hovered && axis === DragAxis.Column
      ? groupIds.map((id) => GROUP_CONTENT_PREFIX + id)
      : [];
  const nearestId = findNearest([...ids, ...contentIds], search);
  const bounds = nearestId && boundsById.get(nearestId);

  if (!nearestId || !bounds) {
    return hovered?.groupId
      ? { id: hovered.groupId, side: DropSide.Into }
      : null;
  }

  // ближе всего содержимое группы: указатель над ним или под ним
  if (nearestId.startsWith(GROUP_CONTENT_PREFIX)) {
    return {
      id: nearestId.slice(GROUP_CONTENT_PREFIX.length),
      side:
        pointer.y > bounds.bottom || isGroupActive
          ? DropSide.After
          : DropSide.Into,
    };
  }

  if (groupIds.includes(nearestId) && !isGroupActive) {
    return { id: nearestId, side: getGroupSide(nearestId, bounds, search) };
  }

  return {
    id: nearestId,
    side:
      getFraction(bounds, search) < MIDDLE ? DropSide.Before : DropSide.After,
  };
}

/** Закреплённые стоят первыми: место среди чужих сдвигается к границе между ними и остальными */
function getAllowedPlace(
  place: DropPlace,
  { pinned, rest }: OrderedList,
  isActivePinned: boolean
): DropPlace {
  const isPlacePinned = pinned.includes(place.id);

  if (isPlacePinned === isActivePinned) {
    return place;
  }

  const lastPinned = pinned.at(-1);
  const [firstRest] = rest;

  if (isActivePinned) {
    return lastPinned
      ? { id: lastPinned, side: DropSide.After }
      : { id: firstRest ?? place.id, side: DropSide.Before };
  }

  return firstRest
    ? { id: firstRest, side: DropSide.Before }
    : { id: lastPinned ?? place.id, side: DropSide.After };
}

/** Ключ раскладки: порядок и группы, как они на экране */
export function getLayoutKey(arranged: ArrangedProjects): string {
  return JSON.stringify(getLists(arranged));
}

/** Сдвиги, с которыми элементы списка стоят в новом порядке ids */
function getShifts(
  currentIds: readonly string[],
  ids: readonly string[],
  { boundsById, axis }: DropSearch
): Map<string, Point> {
  const blocks = new Map<string, Bounds>();
  for (const id of currentIds) {
    const bounds = boundsById.get(id);

    if (!bounds) {
      return new Map();
    }

    // раскрытая группа в списке двигается вместе с содержимым
    const content = boundsById.get(GROUP_CONTENT_PREFIX + id);
    const { top, left, right, bottom } = bounds;
    blocks.set(id, { top, left, right, bottom: content?.bottom ?? bottom });
  }

  const slots = [...blocks.values()];
  const [first, second] = slots;

  if (!first || !second) {
    return new Map();
  }

  const shifts = new Map<string, Point>();
  let nextTop = first.top;
  for (const [index, id] of ids.entries()) {
    const own = blocks.get(id);
    const slot = slots[index];

    if (!own || !slot) {
      continue;
    }

    // карточки в ряд одного размера и меняются местами, строки разной высоты встают друг за другом
    shifts.set(
      id,
      axis === DragAxis.Row
        ? { x: slot.left - own.left, y: slot.top - own.top }
        : { x: 0, y: nextTop - own.top }
    );
    nextTop += own.bottom - own.top + (second.top - first.bottom);
  }

  return shifts;
}

/** Куда встанет схваченный, если отпустить сейчас; останется на месте - null */
export function findDrop(search: DropSearch): Drop | null {
  const { arranged, activeId } = search;
  const lists = getLists(arranged);
  const place = findPlace(lists, search);
  const source = lists.find((list) => getIds(list).includes(activeId));

  if (!place || !source || place.id === activeId) {
    return null;
  }

  const isInto = place.side === DropSide.Into;
  const target = lists.find((list) =>
    isInto ? list.groupId === place.id : getIds(list).includes(place.id)
  );

  if (!target) {
    return null;
  }

  const isMoved = target !== source;
  const checkIsOther = (id: string): boolean => id !== activeId;
  const others = {
    ...target,
    pinned: target.pinned.filter(checkIsOther),
    rest: target.rest.filter(checkIsOther),
  };
  const ids = getIds(others);

  if (isInto) {
    return isMoved
      ? {
          ...place,
          groupId: target.groupId,
          ids: [...ids, activeId],
          isMoved,
          shifts: new Map(),
        }
      : null;
  }

  const allowed = getAllowedPlace(
    place,
    others,
    source.pinned.includes(activeId)
  );
  const index =
    ids.indexOf(allowed.id) + (allowed.side === DropSide.After ? 1 : 0);
  ids.splice(index, 0, activeId);
  const currentIds = getIds(target);
  const isSame =
    !isMoved && currentIds.every((id, position) => id === ids[position]);

  if (isSame) {
    return null;
  }

  return {
    ...allowed,
    groupId: target.groupId,
    ids,
    isMoved,
    shifts: isMoved ? new Map() : getShifts(currentIds, ids, search),
  };
}

/** Правка раскладки: перенести и поставить на место */
export function getDropEdit(
  activeId: string,
  { groupId, ids, isMoved }: Drop
): LayoutEdit {
  const order = setOrder(groupId, ids);

  return isMoved
    ? (layout) => order(moveToGroup(activeId, groupId)(layout))
    : order;
}
