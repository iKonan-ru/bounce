/** Участник проекта, которому его можно передать */
export interface ProjectSuccessor {
  id: string;
  name: string;
}

/** Проект человека, которого блокируют или удаляют */
export interface OwnProject {
  id: string;
  name: string;
  people: ProjectSuccessor[];
}

/** Свои проекты человека; пригласившему сами проекты не показываются */
export interface OwnProjects {
  has_projects: boolean;
  projects: OwnProject[];
}

/** Решения по проектам: id проекта - id нового владельца; null - удалить проект */
export type ProjectChoices = Record<string, string | null>;

/** Что удалить вместе с учётной записью */
export interface UserRemoval {
  projects: ProjectChoices;
  shouldDeleteNotes: boolean;
}
