import type { LucideIcon } from 'lucide-react';
import type { Ref } from 'react';
import type {
  ArrangedProjects,
  GroupedProjects,
  LayoutItem,
  Project,
  UseProjectLayoutResult,
} from '@/entities/project';
import type { GroupDialogTarget } from '@/features/project-layout';
import type { AvatarUser } from '@/shared/types';

/** Раздел проекта */
export enum ProjectSection {
  /** Песни */
  Songs = 'songs',
  /** Видео */
  Videos = 'videos',
  /** Этапы и заметки */
  Tasks = 'other',
  /** Дела */
  Plan = 'plan',
  /** Календарь */
  Calendar = 'calendar',
  /** Заметки */
  Notes = 'notes',
  /** Настройки */
  Settings = 'settings',
}

/** Страницы вне проекта, которые подсвечиваются в меню */
export enum AppPath {
  /** Список проектов */
  Projects = '/projects',
  /** Профиль */
  Me = '/me',
  /** Пользователи (главный пользователь) */
  AdminUsers = '/admin/users',
  /** Резервная копия (главный пользователь) */
  AdminBackup = '/admin/backup',
}

/** Что запомнено о боковой панели на устройстве */
export enum SidebarStoredValue {
  /** Панель открыта */
  Open = 'open',
  /** Панель свёрнута */
  Closed = 'closed',
}

/** Раздел проекта в меню */
export interface SectionItem {
  id: ProjectSection;
  label: string;
  icon: LucideIcon;
}

/** Параметры адреса проекта */
export interface ProjectParams {
  projectId: string;
}

/** Ссылка на раздел проекта */
export interface SectionLink {
  to:
    | '/p/$projectId/notes'
    | '/p/$projectId/settings'
    | '/p/$projectId/plan'
    | '/p/$projectId/calendar'
    | '/p/$projectId/songs'
    | '/p/$projectId/tasks'
    | '/p/$projectId/videos';
  params: ProjectParams;
}

/** Пропсы перехода на вход или подключение 2FA */
export interface SignInProps {
  /** Адрес входа или подключения 2FA: тип пути - из роутера */
  to: '/login' | '/setup-2fa';
}

/** Адрес, раздел и проект для вкладок */
export interface UseAppLayoutResult {
  projectId: string | undefined;
  pathname: string;
  pageKey: string;
  section: ProjectSection;
  isOnline: boolean;
  /** Проект для вкладок внизу; вне проекта показывается глобальная навигация */
  tabProjectId: string | undefined;
  /** Раздел для вкладок: только внутри проекта */
  tabSection: ProjectSection | undefined;
}

/** Пропсы вкладок внизу */
export interface TabBarProps {
  projectId: string | undefined;
  section: ProjectSection | undefined;
  pathname: string;
}

/** Постоянный пункт мобильной навигации */
export interface MobileTab {
  label: string;
  project?: Project | undefined;
  icon: LucideIcon;
  isCurrent: boolean;
  link:
    | { to: '/projects' }
    | {
        to:
          | '/p/$projectId/songs'
          | '/p/$projectId/tasks'
          | '/p/$projectId/videos'
          | '/p/$projectId/notes'
          | '/p/$projectId/plan'
          | '/p/$projectId/calendar';
        params: ProjectParams;
      };
}

/** Нижнее меню */
export interface UseTabBarResult {
  tabs: MobileTab[];
  /** Разделы под кнопкой "Ещё"; пусто - кнопки нет */
  more: MobileTab[];
}

/** Пропсы кнопки "Ещё" */
export interface MoreTabProps {
  items: readonly MobileTab[];
}

/** Отдельный пункт нижнего меню */
export interface MobileTabProps {
  item: MobileTab;
}

/** Пропсы боковой панели */
export interface SidebarProps {
  projectId: string | undefined;
  section: ProjectSection;
  pathname: string;
}

/** Состояние, классы и подписи боковой панели */
export interface UseSidebarResult {
  projects: ArrangedProjects | undefined;
  canArrange: boolean;
  onLayoutEdit: UseProjectLayoutResult['onLayoutEdit'];
  avatarUser: AvatarUser | undefined;
  canCreateProjects: boolean;
  isAdmin: boolean;
  isWide: boolean;
  isFloating: boolean;
  itemClassName: string;
  placeClassName: string;
  asideClassName: string;
  headerClassName: string;
  logoLinkClassName: string;
  toggleLabel: string;
  logoTitle: string | undefined;
  projectsLinkClassName: string;
  newProjectTitle: string | undefined;
  newGroupTitle: string | undefined;
  newProjectClassName: string;
  /** Блок "Новая группа" и "Новый проект" под списком */
  createClassName: string;
  /** Группу можно создать: проекты есть и раскладка загружена */
  canAddGroup: boolean;
  newGroupTarget: GroupDialogTarget | null;
  onGroupAddClick: () => void;
  onGroupSubmit: (name: string) => void;
  onGroupDialogClose: () => void;
  usersTitle: string | undefined;
  usersClassName: string;
  backupTitle: string | undefined;
  backupClassName: string;
  profileTitle: string | undefined;
  profileName: string;
  profileClassName: string;
  onToggleClick: () => void;
  onBackdropClick: () => void;
}

/** Пропсы подписи пункта панели */
export interface NavLabelProps {
  text: string;
  isWide: boolean;
}

/** Общие пропсы проектов в боковой панели */
export interface SidebarProjectsBaseProps {
  currentProjectId: string | undefined;
  section: ProjectSection;
  isWide: boolean;
  itemClassName: string;
}

/** Пропсы проектов боковой панели */
export interface SidebarProjectsProps extends SidebarProjectsBaseProps {
  projects: ArrangedProjects;
  canArrange: boolean;
  onLayoutEdit: UseProjectLayoutResult['onLayoutEdit'];
}

/** Пропсы копии строки во время переноса */
export interface SidebarCopyProps {
  item: LayoutItem;
}

/** Пропсы группы проектов в боковой панели */
export interface SidebarGroupProps extends SidebarProjectsBaseProps {
  group: GroupedProjects;
  isOpen: boolean;
  onToggle: (groupId: string) => void;
}

/** Пропсы проекта в боковой панели */
export interface SidebarProjectItemProps extends SidebarProjectsBaseProps {
  project: Project;
  isPinned?: boolean;
}

/** Пропсы раздела проекта в боковой панели */
export interface SidebarSectionItemProps {
  item: SectionItem;
  projectId: string;
  currentSection: ProjectSection | undefined;
  isWide: boolean;
  itemClassName: string;
}

/** Место для хлебных крошек в мобильной шапке */
export interface MobileProfileProps {
  crumbsRef: Ref<HTMLDivElement>;
}
