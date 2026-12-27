import { useEffect, useRef, useState } from 'react';
import type { LayoutItem } from '@/entities/project';
import {
  MOUSE_DRAG_DISTANCE_PX,
  WHOLE_PRESS_DELAY_MS,
  WHOLE_PRESS_TOLERANCE_PX,
} from '@/shared/constants';
import { useDropClick } from '@/shared/hooks';
import type {
  DragMoveEvent,
  DragStartEvent,
  DropAnimationFunction,
} from '@dnd-kit/core';
import { TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
  LANDING_LIMIT_MS,
  LANDING_WAIT_FRAMES,
  NO_SHIFTS,
} from '../constants/motion';
import type {
  Drop,
  Landing,
  LayoutDragParams,
  UseLayoutDragResult,
} from '../types/layout';
import { findDrop, getDropEdit, getLayoutKey } from '../utils/drop';
import { playLanding } from '../utils/motion';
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
  const [landing, setLanding] = useState<Landing | null>(null);
  const [cancelCount, setCancelCount] = useState(0);
  const { onPick, onDrop } = useDropClick(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const layoutKey = getLayoutKey(arranged);
  const layoutKeyRef = useRef(layoutKey);
  useEffect(() => {
    layoutKeyRef.current = layoutKey;
  }, [layoutKey]);
  useEffect(() => {
    if (!landing) {
      return;
    }

    const timer = setTimeout(() => setLanding(null), LANDING_LIMIT_MS);

    return () => clearTimeout(timer);
  }, [landing]);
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

  // в новой раскладке раздвигать уже нечего: элементы стоят на своих местах
  const landingShifts =
    landing?.layoutKey === layoutKey ? landing.shifts : undefined;
  const shifts = drop?.shifts ?? landingShifts ?? NO_SHIFTS;

  const onStop = (done: Drop | null): void => {
    onDrop();
    setActiveId(null);
    setDrop(null);

    if (activeId) {
      setLanding({
        id: activeId,
        groupId: done?.groupId ?? null,
        layoutKey,
        shifts: done?.shifts ?? NO_SHIFTS,
      });
    }
  };
  const onDragEnd = (): void => {
    onStop(drop);

    if (activeId && drop) {
      onLayoutEdit(getDropEdit(activeId, drop));
    }
  };
  const onDragCancel = (): void => {
    onStop(null);
    setCancelCount((count) => count + 1);
  };
  const dropAnimation: DropAnimationFunction = async ({ dragOverlay }) => {
    // NO_SHIFTS - отпустили там же, где взяли: новой раскладки не будет
    const isLayoutChanging = landing?.shifts !== NO_SHIFTS;
    for (
      let frame = 0;
      isLayoutChanging &&
      frame < LANDING_WAIT_FRAMES &&
      layoutKeyRef.current === landing?.layoutKey;
      frame++
    ) {
      await new Promise(requestAnimationFrame);
    }

    if (landing && rootRef.current) {
      await playLanding(rootRef.current, landing, dragOverlay.node);
    }

    setLanding(null);
  };

  return {
    dragState: {
      axis,
      isDisabled: !canArrange,
      drop,
      shifts,
      landingId: landing?.id,
    },
    rootRef,
    motionKey: `${layoutKey}:${cancelCount}`,
    isShifting: activeId !== null || landingShifts !== undefined,
    dropAnimation,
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
      setLanding(null);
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
    onDragCancel,
  };
}
