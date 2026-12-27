import type { ChangeEvent, FormEvent, RefObject } from 'react';
import type {
  GroupedProjects,
  LayoutItem,
  Project,
  UseProjectLayoutResult,
} from '@/entities/project';

/** Группа в меню проекта */
export interface GroupOption {
  id: string;
  name: string;
}

/** Действия с проектом в раскладке */
export interface ProjectActions {
  groups: readonly GroupOption[];
  /** Раскладка загружена и её можно менять */
  canArrange: boolean;
  onPinToggle: (projectId: string) => void;
  /** null - убрать из группы */
  onGroupChange: (projectId: string, groupId: string | null) => void;
  /** Создать группу и сразу перенести в неё проект */
  onGroupCreate: (projectId: string) => void;
}

/** Пропсы меню проекта */
export interface ProjectMenuProps {
  project: Project;
  isPinned: boolean;
  groupId: string | null;
  actions: ProjectActions;
}

/** Пропсы карточки проекта */
export type ProjectCardProps = ProjectMenuProps;

/** Пропсы сетки карточек */
export interface ProjectGridProps {
  pinned?: readonly Project[] | undefined;
  projects?: readonly Project[];
  groupId: string | null;
  actions: ProjectActions;
}

/** Действия с группой */
export interface GroupActions {
  onRename: (groupId: string) => void;
  onDelete: (groupId: string) => void;
}

/** Пропсы группы проектов */
export interface GroupSectionProps extends GroupActions {
  group: GroupedProjects;
  isOpen: boolean;
  onToggle: (groupId: string) => void;
  actions: ProjectActions;
}

/** Часть общего списка: группа или проекты подряд между группами */
export type LayoutChunk =
  | { id: string; group: GroupedProjects; projects?: undefined }
  | {
      id: string;
      pinned?: Project[];
      projects: Project[];
      group?: undefined;
    };

/** Какой список переставляют: закреплённые или остальные */
export enum OrderPart {
  /** Закреплённые */
  Pinned = 'pinned',
  /** Остальные */
  Rest = 'rest',
}

/** Перестановка: groupId null - общий список */
export type OnOrderChange = (
  groupId: string | null,
  part: OrderPart,
  from: string,
  to: string
) => void;

/** Пропсы режима порядка */
export interface ProjectsOrderProps {
  pinned: readonly Project[];
  items: readonly LayoutItem[];
  onOrderChange: OnOrderChange;
}

/** Пропсы одного переставляемого списка */
export interface OrderListProps {
  title: string;
  items: readonly LayoutItem[];
  onReorder: (from: string, to: string) => void;
}

/** Пропсы строки режима порядка */
export interface OrderRowProps {
  item: LayoutItem;
}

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

/** Состояние групп и порядка на странице проектов */
export interface UseProjectGroupsResult {
  actions: ProjectActions;
  checkIsGroupOpen: (groupId: string) => boolean;
  onGroupToggle: (groupId: string) => void;
  dialogTarget: GroupDialogTarget | null;
  onGroupAdd: () => void;
  onGroupRename: (groupId: string) => void;
  onDialogSubmit: (name: string) => void;
  onDialogClose: () => void;
  /** Группа, которую спрашивают, удалить ли */
  deletingGroup: GroupOption | undefined;
  onGroupDelete: (groupId: string) => void;
  onDeleteOpenChange: (isOpen: boolean) => void;
  onDeleteConfirm: () => void;
  canOrder: boolean;
  isOrdering: boolean;
  orderRef: RefObject<HTMLDivElement | null>;
  orderToggleRef: RefObject<HTMLButtonElement | null>;
  onOrderToggle: () => void;
  onOrderChange: OnOrderChange;
}

/** Что нужно группам от раскладки */
export type UseProjectGroupsParams = Pick<
  UseProjectLayoutResult,
  'arranged' | 'layout' | 'canArrange' | 'onLayoutEdit'
>;
