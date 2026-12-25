import type { ReactNode } from 'react';
import type { Post } from '@/entities/post';
import type { Project } from '@/entities/project';
import type { TaskStage } from '@/entities/project-task';
import type { SongWithStages } from '@/entities/song';
import type { Task } from '@/entities/task';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import type { PlanGroup } from '@/shared/types';
import type { PlanItem } from '@/widgets/plan';

/** Чьи дела показаны */
export enum PlanScope {
  /** Где я среди исполнителей */
  Mine = 'mine',
  /** Всех участников */
  All = 'all',
}

/** Записи проекта, из которых собираются дела */
export interface PlanData {
  project: Project;
  songs: readonly SongWithStages[];
  videos: readonly Video[];
  taskStages: readonly TaskStage[];
  tasks: readonly Task[];
  posts: readonly Post[];
  videoPosts: readonly VideoPost[];
}

/** Общие поля дел */
interface EntryBase {
  /** Включает вид записи: id разных коллекций могут совпасть */
  id: string;
  due: string;
  isDone: boolean;
  /** Когда сделано: порядок в "Сделано" */
  doneAt: string;
  assignees: readonly string[];
}

/** Дело, этап или публикация - исходная запись, а не копия */
export type PlanEntry = EntryBase &
  (
    | { kind: 'work'; item: PlanItem }
    | { kind: 'music'; post: Post; songTitle: string }
    | { kind: 'video'; post: VideoPost; videoTitle: string }
  );

/** Пропсы строки раздела */
export interface PlanEntryRowProps {
  entry: PlanEntry;
  projectId: string;
  canWork: boolean;
  /** Показать, кто делает */
  showPeople: boolean;
  onOpen: (id: string) => void;
}

/** Пропсы окна с подробностями */
export interface PlanEntryDialogProps {
  entry: PlanEntry;
  projectId: string;
  canWork: boolean;
  onClose: () => void;
}

/** Пропсы списка дел */
export interface PlanListProps {
  entries: readonly PlanEntry[];
  renderEntry: (entry: PlanEntry) => ReactNode;
}

/** Пропсы группы одного срока */
export interface PlanGroupSectionProps extends Pick<
  PlanListProps,
  'renderEntry'
> {
  group: PlanGroup<PlanEntry>;
}

/** Пропсы свёрнутой группы внизу: "Без срока", "Сделано" */
export interface CollapsedSectionProps extends PlanListProps {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
}

/** Вкладка "Мои" или "Все" */
export interface ScopeOption {
  value: PlanScope;
  label: string;
  /** Сколько ещё не сделано */
  count: number;
}

/** Состояние и действия раздела */
export interface UsePlanResult {
  projectId: string;
  canWork: boolean;
  scope: PlanScope;
  scopeOptions: ScopeOption[];
  onScopeSelect: (scope: PlanScope) => void;
  /** Дела со сроком по группам */
  groups: PlanGroup<PlanEntry>[];
  undated: PlanEntry[];
  isUndatedOpen: boolean;
  onUndatedToggle: () => void;
  done: PlanEntry[];
  isDoneOpen: boolean;
  onDoneToggle: () => void;
  /** На меня записано хотя бы одно несделанное дело */
  hasMine: boolean;
  /** Ни у кого в проекте нет несделанных дел */
  isAllEmpty: boolean;
  /** На открытой вкладке нет несделанных дел */
  isEmpty: boolean;
  isOnline: boolean;
  isLoading: boolean;
  isError: boolean;
  /** Часть записей ещё не загружалась на это устройство */
  isIncomplete: boolean;
  opened: PlanEntry | undefined;
  onOpen: (id: string) => void;
  onClose: () => void;
  isCreating: boolean;
  onCreateClick: () => void;
  onCreateClose: () => void;
  onCreated: (task: Task) => void;
}
