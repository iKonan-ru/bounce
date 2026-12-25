import type { Project } from '@/entities/project';

/** Результат хука охраны проекта */
export interface UseProjectGuardResult {
  /** Проекта нет или доступ к нему закрыли */
  isGone: boolean;
  projectId: string;
  project: Project | undefined;
  /** Заголовок раздела с общей шапкой проекта; на остальных страницах его нет */
  sectionTitle: string | undefined;
}
