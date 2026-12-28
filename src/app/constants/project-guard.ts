import { DIRECTION_LABELS } from '@/entities/project';

/** Id маршрута проекта */
export const PROJECT_ROUTE_ID = '/app/p/$projectId';

/** Статусы ответа: проекта нет или доступ к нему закрыли */
export const PROJECT_GONE_STATUSES: ReadonlySet<number> = new Set([403, 404]);

/** Разделы проекта с общей шапкой: последняя часть адреса и заголовок */
export const SECTION_TITLES: Record<string, string> = {
  songs: DIRECTION_LABELS.music,
  videos: DIRECTION_LABELS.video,
  tasks: DIRECTION_LABELS.other,
  plan: 'Дела',
  calendar: 'Календарь',
  notes: 'Заметки',
};
