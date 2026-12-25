import type { Task } from '@/entities/task';
import type { PlanItem } from './plan';

/** Пропсы дел песни или видео: заполнено одно из двух */
export interface MaterialTasksProps {
  projectId: string;
  songId?: string;
  videoId?: string;
}

/** Дела песни или видео и открытые окна */
export interface UseMaterialTasksResult {
  items: PlanItem[];
  /** Привязка, с которой открывается новое дело */
  media: Pick<Task, 'song' | 'video'>;
  canWork: boolean;
  /** Дела не загрузились, и сохранённых нет */
  isError: boolean;
  opened: Task | undefined;
  isCreating: boolean;
  onOpen: (id: string) => void;
  onDialogOpenChange: (isOpen: boolean) => void;
  onCreateClick: () => void;
  onCreateClose: () => void;
}
