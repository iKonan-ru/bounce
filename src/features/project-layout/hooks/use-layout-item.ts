import { useContext } from 'react';
import { cn } from '@/shared/utils';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useCombinedRefs } from '@dnd-kit/utilities';
import { GROUP_CONTENT_PREFIX, TARGET_CLASS_NAME } from '../constants/layout';
import type {
  UseGroupContentResult,
  UseLayoutItemResult,
} from '../types/layout';
import { DragAxis, DropSide } from '../types/layout';
import { DragContext } from '../ui/drag-context';
import { getLineClassName } from '../utils/line';

/** Проект или группа: можно схватить, рядом или внутрь - поставить другой */
export function useLayoutItem(
  id: string,
  isGroupOpen = false
): UseLayoutItemResult {
  const { axis, isDisabled, drop } = useContext(DragContext);
  const draggable = useDraggable({ id, disabled: isDisabled });
  const droppable = useDroppable({ id, disabled: isDisabled });
  const setNodeRef = useCombinedRefs(
    draggable.setNodeRef,
    droppable.setNodeRef
  );
  // у раскрытой группы в списке место после неё - под её содержимым
  const isAfterContent =
    isGroupOpen && axis === DragAxis.Column && drop?.side === DropSide.After;
  const lineSide = drop?.id === id && !isAfterContent ? drop.side : undefined;

  return {
    setNodeRef,
    listeners: draggable.listeners,
    dragClassName: cn(getLineClassName(axis, lineSide), {
      'select-none [-webkit-touch-callout:none]': !isDisabled,
      'opacity-40': draggable.isDragging,
      [TARGET_CLASS_NAME]: drop?.isMoved && drop.groupId === id,
    }),
  };
}

/** Раскрытое содержимое группы: в него тоже можно перенести */
export function useGroupContent(
  groupId: string,
  isOpen: boolean
): UseGroupContentResult {
  const { axis, isDisabled, drop } = useContext(DragContext);
  const { setNodeRef } = useDroppable({
    id: GROUP_CONTENT_PREFIX + groupId,
    disabled: isDisabled || !isOpen,
  });
  const isLineShown =
    isOpen &&
    axis === DragAxis.Column &&
    drop?.id === groupId &&
    drop.side === DropSide.After;

  return {
    setNodeRef,
    dragClassName: cn(
      getLineClassName(axis, isLineShown ? DropSide.After : undefined)
    ),
  };
}
