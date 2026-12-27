import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import type {
  ArrangedProjects,
  LayoutItem,
  UseProjectLayoutResult,
} from '@/entities/project';
import type {
  Announcements,
  CollisionDetection,
  DragMoveEvent,
  DragStartEvent,
  DraggableSyntheticListeners,
  SensorDescriptor,
  SensorOptions,
} from '@dnd-kit/core';

/** Открытое окно группы: новая (для проекта или пустая) или переименование */
export interface GroupDialogTarget {
  groupId?: string;
  projectId?: string;
  name: string;
}

/** Пропсы окна группы */
export interface GroupDialogProps {
  target: GroupDialogTarget;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

/** Состояние окна группы */
export interface UseGroupDialogResult {
  name: string;
  isSubmitDisabled: boolean;
  onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => void;
  onOpenChange: (isOpen: boolean) => void;
}

/** Как стоят соседние элементы */
export enum DragAxis {
  /** Рядом: карточки в несколько колонок */
  Row = 'row',
  /** Друг под другом */
  Column = 'column',
}

/** Куда относительно элемента встанет схваченный */
export enum DropSide {
  /** Перед ним */
  Before = 'before',
  /** После него */
  After = 'after',
  /** Внутрь группы */
  Into = 'into',
}

/** Место: элемент под указателем и сторона */
export interface DropPlace {
  /** Id проекта или группы */
  id: string;
  side: DropSide;
}

/** Место, куда встанет схваченный, и новый порядок там */
export interface Drop extends DropPlace {
  /** null - общий список */
  groupId: string | null;
  /** Id по порядку вместе со схваченным */
  ids: string[];
  /** Схваченный переходит из одной группы в другую или в общий список */
  isMoved: boolean;
}

/** Точка на экране */
export interface Point {
  x: number;
  y: number;
}

/** Границы элемента на экране */
export interface Bounds {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

/** Где искать место: границы всех элементов, указатель и расположение соседей */
export interface DropSearch {
  arranged: ArrangedProjects;
  activeId: string;
  boundsById: Pick<ReadonlyMap<string, Bounds>, 'get' | 'has'>;
  pointer: Point;
  axis: DragAxis;
}

/** Общий список или группа: закреплённые, потом остальные */
export interface OrderedList {
  /** null - общий список */
  groupId: string | null;
  pinned: string[];
  rest: string[];
}

/** Состояние переноса для элементов внутри */
export interface DragState {
  axis: DragAxis;
  isDisabled: boolean;
  drop: Drop | null;
}

/** Что нужно переносу от раскладки */
export type LayoutDragParams = Pick<
  UseProjectLayoutResult,
  'canArrange' | 'onLayoutEdit'
> & {
  arranged: ArrangedProjects;
  axis: DragAxis;
};

/** Пропсы области, внутри которой переносят проекты и группы */
export interface LayoutDragAreaProps extends LayoutDragParams {
  /** Вид схваченного */
  renderCopy: (item: LayoutItem) => ReactNode;
  children: ReactNode;
}

/** Перенос проектов и групп */
export interface UseLayoutDragResult {
  dragState: DragState;
  sensors: SensorDescriptor<SensorOptions>[];
  announcements: Announcements;
  /** Схваченный проект или группа */
  activeItem: LayoutItem | undefined;
  /** Куда перейдёт проект: подпись под схваченным */
  targetLabel: string | undefined;
  collisionDetection: CollisionDetection;
  onDragStart: (event: DragStartEvent) => void;
  onDragMove: (event: DragMoveEvent) => void;
  onDragEnd: () => void;
  onDragCancel: () => void;
}

/** Пропсы корня области переноса */
export interface DragRootProps {
  children: ReactNode;
}

/** Проект или группа, которые можно схватить */
export interface UseLayoutItemResult {
  setNodeRef: (element: HTMLElement | null) => void;
  /** На то, за что хватают: ссылку или кнопку */
  listeners: DraggableSyntheticListeners;
  /** Бледность на прежнем месте, линия места и подсветка группы */
  dragClassName: string;
}

/** Раскрытое содержимое группы */
export interface UseGroupContentResult {
  setNodeRef: (element: HTMLElement | null) => void;
  dragClassName: string;
}
