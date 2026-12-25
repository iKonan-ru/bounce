import type { Task } from '@/entities/task';
import type { MenuOption } from '@/shared/types';

/** Пропсы окна задачи */
export interface TaskDialogProps {
  task: Task;
  /** Можно править задачу */
  canWork: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Данные и действия окна задачи */
export interface UseTaskDialogResult {
  /** Задача сделана */
  isDone: boolean;
  /** Срок прошёл, а задача не сделана */
  isOverdue: boolean;
  due: string;
  assignees: string[];
  mediaValue: string;
  mediaOptions: MenuOption<string>[];
  hasMedia: boolean;
  isDeleting: boolean;
  onDoneChange: (isDone: boolean) => void;
  onTitleCommit: (title: string) => void;
  onDueChange: (due: string) => void;
  onAssigneesChange: (assignees: string[]) => void;
  onMediaChange: (value: string) => void;
  onDeleteConfirm: () => void;
  onCloseClick: () => void;
}
