import type { ReactNode } from 'react';
import type { Task } from '@/entities/task';
import type { FilterTab, PlanGroup } from '@/shared/types';
import type { PlanEntry } from '@/widgets/plan';

/** Чьи дела показаны */
export enum PlanScope {
  /** Где я среди исполнителей */
  Mine = 'mine',
  /** Всех участников */
  All = 'all',
}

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

/** Состояние и действия раздела */
export interface UsePlanResult {
  projectId: string;
  canWork: boolean;
  scope: PlanScope;
  /** Вкладки со счётчиком несделанного */
  scopeOptions: FilterTab<PlanScope>[];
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
