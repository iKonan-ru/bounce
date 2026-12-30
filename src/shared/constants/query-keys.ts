import type { CollectionResponses } from '../api/pb-types';
import { Collections } from '../api/pb-types';
import { QueryRoot } from '../types/query-keys';

/** Вторая часть ключа списков песен проекта */
export const PROJECT_SEGMENT = 'project';

/** Третья часть ключа раздела "Все заметки" */
export const ALL_NOTES_SEGMENT = 'all';

/** Секреты в ответах или ключах: эти запросы на устройстве не сохраняются */
export const SECRET_ROOTS: ReadonlySet<string> = new Set([
  QueryRoot.TotpSetup,
  QueryRoot.AccessLink,
  QueryRoot.AiRequest,
]);

/**
 * Изменение записи коллекции PocketBase (realtime) перечитывает запросы с этим корнем
 *
 * Этапы приходят внутри песен (expand), поэтому их изменения перечитывают песни. Порядок -
 * порядок подписок
 */
export const REALTIME_ROOTS = {
  [Collections.Projects]: QueryRoot.Projects,
  [Collections.Songs]: QueryRoot.Songs,
  [Collections.Videos]: QueryRoot.Videos,
  [Collections.VideoStages]: QueryRoot.Videos,
  [Collections.ProjectTasks]: QueryRoot.ProjectTasks,
  [Collections.OtherStages]: QueryRoot.TaskStages,
  [Collections.SongStages]: QueryRoot.Songs,
  [Collections.StageTemplates]: QueryRoot.StageTemplates,
  [Collections.PromoTemplates]: QueryRoot.PromoTemplates,
  [Collections.Notes]: QueryRoot.Notes,
  [Collections.Tasks]: QueryRoot.Tasks,
  [Collections.Events]: QueryRoot.Events,
  [Collections.Posts]: QueryRoot.Posts,
  [Collections.VideoPosts]: QueryRoot.VideoPosts,
  [Collections.ProjectLayouts]: QueryRoot.ProjectLayout,
} as const satisfies Partial<Record<keyof CollectionResponses, QueryRoot>>;
