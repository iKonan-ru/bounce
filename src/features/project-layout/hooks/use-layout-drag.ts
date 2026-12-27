import { useState } from 'react';
import type { LayoutItem } from '@/entities/project';
import {
  MOUSE_DRAG_DISTANCE_PX,
  WHOLE_PRESS_DELAY_MS,
  WHOLE_PRESS_TOLERANCE_PX,
} from '@/shared/constants';
import { useDropClick } from '@/shared/hooks';
import type { DragMoveEvent, DragStartEvent } from '@dnd-kit/core';
import { TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import type {
  Drop,
  LayoutDragParams,
  UseLayoutDragResult,
} from '../types/layout';
import { findDrop, getDropEdit } from '../utils/drop';
import { LeftButtonSensor } from '../utils/mouse-sensor';

/** Перенос проектов и групп: мышью - потянуть, пальцем - нажать и подержать */
export function useLayoutDrag({
  arranged,
  axis,
  canArrange,
  onLayoutEdit,
}: LayoutDragParams): UseLayoutDragResult {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const { onPick, onDrop } = useDropClick(true);
  const sensors = useSensors(
    useSensor(LeftButtonSensor, {
      activationConstraint: { distance: MOUSE_DRAG_DISTANCE_PX },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: WHOLE_PRESS_DELAY_MS,
        tolerance: WHOLE_PRESS_TOLERANCE_PX,
      },
    })
  );
  const groups = arranged.items.flatMap((item) => item.group ?? []);
  const projects = [
    arranged.pinned,
    arranged.items.flatMap((item) => item.project ?? []),
    ...groups.flatMap((group) => [group.pinned, group.projects]),
  ].flat();
  const items: LayoutItem[] = [
    ...groups.map((group) => ({ id: group.id, group })),
    ...projects.map((project) => ({ id: project.id, project })),
  ];
  const activeItem = items.find((item) => item.id === activeId);
  const targetName = groups.find((group) => group.id === drop?.groupId)?.name;
  const placeLabel = targetName ? `В группу "${targetName}"` : 'Без группы';
  const targetLabel = drop?.isMoved ? placeLabel : undefined;

  const onStop = (): void => {
    onDrop();
    setActiveId(null);
    setDrop(null);
  };
  const onDragEnd = (): void => {
    onStop();

    if (activeId && drop) {
      onLayoutEdit(getDropEdit(activeId, drop));
    }
  };

  return {
    dragState: { axis, isDisabled: !canArrange, drop },
    sensors,
    announcements: {
      onDragStart: () => undefined,
      onDragOver: () => undefined,
      onDragEnd: () => targetLabel ?? 'Перенос закончен.',
      onDragCancel: () => 'Перенос отменён.',
    },
    activeItem,
    targetLabel,
    collisionDetection: ({ active, droppableRects, pointerCoordinates }) => {
      const found =
        pointerCoordinates &&
        findDrop({
          arranged,
          activeId: String(active.id),
          boundsById: droppableRects,
          pointer: pointerCoordinates,
          axis,
        });

      return found ? [{ id: found.id, data: { drop: found } }] : [];
    },
    onDragStart: ({ active }: DragStartEvent) => {
      onPick();
      setActiveId(String(active.id));
    },
    onDragMove: ({ collisions }: DragMoveEvent) => {
      const found: Drop | null = collisions?.[0]?.data?.drop ?? null;
      setDrop((current) =>
        current?.id === found?.id && current?.side === found?.side
          ? current
          : found
      );
    },
    onDragEnd,
    onDragCancel: onStop,
  };
}
