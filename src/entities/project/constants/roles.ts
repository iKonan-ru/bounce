import type { MenuOption } from '@/shared/types';
import type { Project } from '../types/project';
import type { MemberRole } from '../types/roles';
import { ProjectRole } from '../types/roles';

/** Подписи ролей */
export const ROLE_LABEL: Record<ProjectRole, string> = {
  [ProjectRole.Owner]: 'Владелец',
  [ProjectRole.Editor]: 'Редактор',
  [ProjectRole.Contributor]: 'Исполнитель',
  [ProjectRole.Commenter]: 'Просмотр и заметки',
  [ProjectRole.Viewer]: 'Только просмотр',
};

/** Что может каждая роль - для подсказки при выборе */
export const ROLE_HINT: Record<ProjectRole, string> = {
  [ProjectRole.Owner]: 'Всё, включая участников и удаление проекта',
  [ProjectRole.Editor]: 'Материалы, этапы, публикации и заметки',
  [ProjectRole.Contributor]: 'Статусы, подэтапы и заметки',
  [ProjectRole.Commenter]: 'Просмотр и свои заметки, без изменения прогресса',
  [ProjectRole.Viewer]: 'Только смотрит',
};

/** Роли участников по порядку */
export const MEMBER_ROLES: readonly MemberRole[] = [
  ProjectRole.Editor,
  ProjectRole.Contributor,
  ProjectRole.Commenter,
  ProjectRole.Viewer,
];

/** Роли на выбор с пояснениями */
export const MEMBER_ROLE_OPTIONS: readonly MenuOption<MemberRole>[] =
  MEMBER_ROLES.map((role) => ({
    value: role,
    label: ROLE_LABEL[role],
    hint: ROLE_HINT[role],
  }));

/** Поле проекта со списком людей этой роли */
export const ROLE_FIELD = {
  [ProjectRole.Editor]: 'editors',
  [ProjectRole.Contributor]: 'contributors',
  [ProjectRole.Commenter]: 'commenters',
  [ProjectRole.Viewer]: 'viewers',
} as const satisfies Record<MemberRole, keyof Project>;

/** Роли, которым право загружать файлы даёт владелец; редактор загружает всегда */
export const UPLOAD_CHOICE_ROLES: ReadonlySet<string> = new Set<ProjectRole>([
  ProjectRole.Contributor,
  ProjectRole.Commenter,
]);

/** Роли, которые правят песни, этапы и шаблон */
export const EDIT_ROLES: ReadonlySet<ProjectRole | null> = new Set<ProjectRole>(
  [ProjectRole.Owner, ProjectRole.Editor]
);

/** Роли, которые ведут работу по этапам и пишут заметки */
export const WORK_ROLES: ReadonlySet<ProjectRole | null> = new Set<ProjectRole>(
  [ProjectRole.Owner, ProjectRole.Editor, ProjectRole.Contributor]
);
