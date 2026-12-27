import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DRAG_OVERLAY_Z_INDEX } from '@/shared/constants';
import { cn } from '@/shared/utils';
import { DndContext, DragOverlay, useDroppable } from '@dnd-kit/core';
import { DRAG_ROOT_ID } from '../constants/layout';
import { useLayoutDrag } from '../hooks/use-layout-drag';
import type { DragRootProps, LayoutDragAreaProps } from '../types/layout';
import { DragAxis } from '../types/layout';
import { DragContext } from './drag-context';

/** Корень: за его пределами места нет */
function DragRoot({ children }: DragRootProps): ReactNode {
  const { setNodeRef } = useDroppable({ id: DRAG_ROOT_ID });

  return <div ref={setNodeRef}>{children}</div>;
}

/**
 * Область, внутри которой проекты и группы переносят на новое место
 *
 * Схваченный рисуется поверх страницы, место показывает линия, а группу - подсветка и подпись
 */
export function LayoutDragArea({
  renderCopy,
  children,
  ...params
}: LayoutDragAreaProps): ReactNode {
  const {
    dragState,
    sensors,
    announcements,
    activeItem,
    targetLabel,
    collisionDetection,
    onDragStart,
    onDragMove,
    onDragEnd,
    onDragCancel,
  } = useLayoutDrag(params);

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <DragContext value={dragState}>
        <DragRoot>{children}</DragRoot>
      </DragContext>
      {createPortal(
        <DragOverlay dropAnimation={null} zIndex={DRAG_OVERLAY_Z_INDEX}>
          {activeItem && (
            <div
              className={cn('relative cursor-grabbing', {
                // копия уже списка: справа от неё видно, куда она встанет
                'w-4/5': params.axis === DragAxis.Column,
              })}
            >
              <div className="animate-lift overflow-hidden rounded-xl bg-panel shadow-xl ring-1 ring-border/80 dark:ring-border/60">
                {renderCopy(activeItem)}
              </div>
              {targetLabel && (
                <span className="absolute top-full left-3 mt-2 max-w-full truncate rounded-lg bg-tape px-2.5 py-1 text-xs font-medium text-tape-ink">
                  {targetLabel}
                </span>
              )}
            </div>
          )}
        </DragOverlay>,
        document.body
      )}
    </DndContext>
  );
}
