import type PocketBase from 'pocketbase';
import { getCollection, Collections } from '@/shared/api';
import { MEMBER_ROLES, ROLE_FIELD } from '../constants/roles';
import { ProjectDirection } from '../types/directions';
import type { Project } from '../types/project';
import type { Roles, NewProject } from '../types/projects';
import type { MemberRole } from '../types/roles';

/** Поля проекта со списками ролей: у каждого одна роль, владельца в списках нет */
export function getRoleFields(
  owner: string,
  roles: Roles
): Record<string, string[]> {
  const seenIds = new Set([owner]);
  const checkIsFirstSeen = (id: string): boolean => {
    if (seenIds.has(id)) {
      return false;
    }

    seenIds.add(id);

    return true;
  };

  return Object.fromEntries(
    MEMBER_ROLES.map((role) => [
      ROLE_FIELD[role],
      (roles[role] ?? []).filter(checkIsFirstSeen),
    ])
  );
}

/** Новый проект пустой: шаблон этапов заполняется в его настройках */
export function createProject(
  client: PocketBase,
  input: NewProject
): Promise<Project> {
  return getCollection(client, Collections.Projects).create<Project>({
    name: input.name.trim(),
    owner: input.owner,
    music_release_enabled: input.isReleaseEnabled ?? false,
    directions: input.directions ?? [ProjectDirection.music],
    ...getRoleFields(input.owner, input.roles ?? {}),
  });
}

/**
 * Дать человеку роль в проекте или закрыть доступ (null)
 *
 * Меняется только он: списки целиком стёрли бы того, кто в это время вступил по приглашению. Право
 * загружать файлы новая роль приносит с сервера (pb_hooks/lib/roles.js)
 */
export function setMemberRole(
  client: PocketBase,
  projectId: string,
  userId: string,
  nextRole: MemberRole | null
): Promise<Project> {
  const changes = MEMBER_ROLES.map((role) => {
    const modifier = role === nextRole ? '+' : '-';

    return [`${ROLE_FIELD[role]}${modifier}`, userId];
  });

  return getCollection(client, Collections.Projects).update<Project>(
    projectId,
    Object.fromEntries(changes)
  );
}

/** Разрешить или запретить участнику загружать файлы */
export function setMemberUpload(
  client: PocketBase,
  projectId: string,
  userId: string,
  canUpload: boolean
): Promise<Project> {
  const modifier = canUpload ? '+' : '-';

  return getCollection(client, Collections.Projects).update<Project>(
    projectId,
    { [`uploaders${modifier}`]: userId }
  );
}

/** Передать проект участнику; прежний владелец остаётся редактором (pb_hooks/accounts.pb.js) */
export function changeProjectOwner(
  client: PocketBase,
  projectId: string,
  ownerId: string
): Promise<unknown> {
  return client.send(
    `/api/bounce/projects/${encodeURIComponent(projectId)}/owner`,
    { method: 'POST', body: { owner: ownerId } }
  );
}
