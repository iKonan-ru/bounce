import type { Project } from './project';

/** Группа проектов в раскладке */
export interface ProjectGroup {
  id: string;
  name: string;
  /** Id проектов по порядку */
  projects: string[];
}

/** Как человек разложил свои проекты; у каждого своя */
export interface ProjectLayout {
  /** Группы и проекты без группы одним списком: id по порядку */
  order: string[];
  /** Id закреплённых: они стоят в начале своей группы или общего списка */
  pinned: string[];
  groups: ProjectGroup[];
}

/** Группа с проектами: закреплённые отдельно */
export interface GroupedProjects {
  id: string;
  name: string;
  pinned: Project[];
  projects: Project[];
}

/** Элемент общего списка: группа или проект без группы */
export type LayoutItem =
  | { id: string; group: GroupedProjects; project?: undefined }
  | { id: string; project: Project; group?: undefined };

/** Проекты по раскладке */
export interface ArrangedProjects {
  /** Закреплённые проекты без группы */
  pinned: Project[];
  items: LayoutItem[];
}

/** Правка раскладки */
export type LayoutEdit = (layout: ProjectLayout) => ProjectLayout;

/** Проекты по раскладке и её правка */
export interface UseProjectLayoutResult {
  /** Пока проекты не загружены - нет */
  arranged: ArrangedProjects | undefined;
  layout: ProjectLayout;
  isPending: boolean;
  /** Проекты не загрузились и показать нечего */
  isLoadFailed: boolean;
  /** Раскладка загружена: без неё правка затёрла бы сохранённую */
  canArrange: boolean;
  onLayoutEdit: (edit: LayoutEdit) => void;
}

/** Свёрнутые группы */
export interface UseClosedGroupsResult {
  checkIsGroupOpen: (groupId: string) => boolean;
  onGroupToggle: (groupId: string) => void;
}
