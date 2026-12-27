import type {
  GroupedProjects,
  LayoutItem,
  Project,
  UseProjectLayoutResult,
} from '@/entities/project';
import type { DragAxis, GroupDialogTarget } from '@/features/project-layout';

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

/** Действия с группой */
export interface GroupActions {
  onRename: (groupId: string) => void;
  onDelete: (groupId: string) => void;
}

/** Пропсы карточки группы */
export interface GroupCardProps extends GroupActions {
  group: GroupedProjects;
  /** Место среди карточек: к ней указывает уголок содержимого */
  index: number;
  isOpen: boolean;
  onToggle: (groupId: string) => void;
  actions: ProjectActions;
}

/** Пропсы содержимого карточки проекта */
export type ProjectFaceProps = Pick<ProjectMenuProps, 'project' | 'isPinned'>;

/** Пропсы содержимого карточки группы */
export interface GroupFaceProps {
  group: GroupedProjects;
}

/** Пропсы копии карточки во время переноса */
export interface CardCopyProps {
  item: LayoutItem;
}

/** Состояние групп на странице проектов */
export interface UseProjectGroupsResult {
  actions: ProjectActions;
  /** Как стоят карточки: рядом или друг под другом */
  axis: DragAxis;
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
}

/** Что нужно группам от раскладки */
export type UseProjectGroupsParams = Pick<
  UseProjectLayoutResult,
  'layout' | 'canArrange' | 'onLayoutEdit'
>;
