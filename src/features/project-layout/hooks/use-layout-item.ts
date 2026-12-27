import { useContext } from 'react';
import { cn } from '@/shared/utils';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useCombinedRefs } from '@dnd-kit/utilities';
import { GROUP_CONTENT_PREFIX, TARGET_CLASS_NAME } from '../constants/layout';
import { LAYOUT_ID_ATTRIBUTE } from '../constants/motion';
import type {
  MotionProps,
  Point,
  UseGroupContentResult,
  UseLayoutItemResult,
} from '../types/layout';
import { DragAxis, DropSide } from '../types/layout';
import { DragContext } from '../ui/drag-context';
import { getLineClassName } from '../utils/line';

/** Метка для движения и сдвиг, пока соседи расступаются */
function getMotionProps(id: string, shift: Point | undefined): MotionProps {
  return {
    [LAYOUT_ID_ATTRIBUTE]: id,
    style: shift && {
      transform: `translate(${shift.x}px, ${shift.y}px)`,
    },
  };
}

/** Проект или группа: можно схватить, рядом или внутрь - поставить другой */
export function useLayoutItem(
  id: string,
  isGroupOpen = false
): UseLayoutItemResult {
  const { axis, isDisabled, drop, shifts, landingId } = useContext(DragContext);
  const draggable = useDraggable({ id, disabled: isDisabled });
  const droppable = useDroppable({ id, disabled: isDisabled });
  const setNodeRef = useCombinedRefs(
    draggable.setNodeRef,
    droppable.setNodeRef
  );
  // у раскрытой группы в списке место после неё - под её содержимым
  const isAfterContent =
    isGroupOpen && axis === DragAxis.Column && drop?.side === DropSide.After;
  const isLineHere = drop?.isMoved && drop.id === id && !isAfterContent;
  const lineSide = isLineHere ? drop.side : undefined;

  return {
    setNodeRef,
    listeners: draggable.listeners,
    motionProps: getMotionProps(id, shifts.get(id)),
    dragClassName: cn(getLineClassName(axis, lineSide), {
      'select-none [-webkit-touch-callout:none]': !isDisabled,
      'opacity-40': draggable.isDragging,
      'opacity-0': landingId === id,
      [TARGET_CLASS_NAME]: drop?.isMoved && drop.groupId === id,
    }),
  };
}

/** Раскрытое содержимое группы: в него тоже можно перенести */
export function useGroupContent(
  groupId: string,
  isOpen: boolean
): UseGroupContentResult {
  const { axis, isDisabled, drop, shifts } = useContext(DragContext);
  const contentId = GROUP_CONTENT_PREFIX + groupId;
  const { setNodeRef } = useDroppable({
    id: contentId,
    disabled: isDisabled || !isOpen,
  });
  const isLineShown =
    isOpen &&
    axis === DragAxis.Column &&
    drop?.isMoved &&
    drop.id === groupId &&
    drop.side === DropSide.After;

  return {
    setNodeRef,
    motionProps: getMotionProps(
      contentId,
      axis === DragAxis.Column ? shifts.get(groupId) : undefined
    ),
    dragClassName: cn(
      getLineClassName(axis, isLineShown ? DropSide.After : undefined)
    ),
  };
}
