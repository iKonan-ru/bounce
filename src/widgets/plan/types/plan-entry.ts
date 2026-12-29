import type { Post } from '@/entities/post';
import type { Project } from '@/entities/project';
import type { TaskStage } from '@/entities/project-task';
import type { SongWithStages } from '@/entities/song';
import type { Task } from '@/entities/task';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import type { PlanItem } from './plan';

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

/** Дела проекта и состояние их загрузки */
export interface UsePlanEntriesResult {
  entries: PlanEntry[];
  isLoading: boolean;
  isError: boolean;
  /** Часть записей ещё не загружалась на это устройство */
  isIncomplete: boolean;
}
