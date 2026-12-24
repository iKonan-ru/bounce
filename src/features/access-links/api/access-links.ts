import { getCollection, pb, Collections, queryKeys } from '@/shared/api';
import type { AbstractObject } from '@/shared/types';
import { getField } from '@/shared/utils';
import { queryOptions } from '@tanstack/react-query';
import type {
  Invite,
  LinkView,
  NewInvite,
  Registration,
} from '../types/access-links';

/** Запрос к маршрутам ссылок (pb_hooks/access-links.pb.js) */
function sendLinkRequest<Result>(
  path: string,
  body: AbstractObject = {}
): Promise<Result> {
  return pb.send<Result>(`/api/bounce/${path}`, { method: 'POST', body });
}

/** Строковое поле ответа */
async function getResponseField(
  request: Promise<unknown>,
  field: string
): Promise<string> {
  const value = getField(await request, field);

  if (typeof value === 'string') {
    return value;
  }

  throw new Error('неожиданный ответ сервера');
}

/** Приглашения проекта, которые ещё не приняли */
export function invitesQuery(projectId: string) {
  return queryOptions({
    queryKey: queryKeys.projects.invites(projectId),
    queryFn: () =>
      getCollection(pb, Collections.AccessLinks).getFullList<Invite>({
        filter: pb.filter('project = {:projectId}', { projectId }),
        sort: '-created',
      }),
  });
}

/** Пригласить в проект; возвращает ключ ссылки */
export function createInvite(
  projectId: string,
  { name, role, canUpload }: NewInvite
): Promise<string> {
  const path = `projects/${encodeURIComponent(projectId)}/invites`;

  return getResponseField(
    sendLinkRequest(path, { name, role, can_upload: canUpload }),
    'token'
  );
}

/** Отозвать приглашение: ссылка перестаёт действовать */
export function revokeInvite(id: string): Promise<boolean> {
  return getCollection(pb, Collections.AccessLinks).delete(id);
}

/** Ссылка для нового пароля пользователя; возвращает её ключ */
export function createPasswordLink(userId: string): Promise<string> {
  return getResponseField(
    sendLinkRequest(`users/${encodeURIComponent(userId)}/password-link`),
    'token'
  );
}

/** Что открывает ссылка */
export function linkQuery(token: string) {
  return queryOptions({
    queryKey: queryKeys.accessLink(token),
    queryFn: () => sendLinkRequest<LinkView>('access-links/view', { token }),
    enabled: token !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
}

/** Создать учётную запись по приглашению; возвращает id проекта */
export function registerByLink(
  token: string,
  registration: Registration
): Promise<string> {
  return getResponseField(
    sendLinkRequest('access-links/register', { token, ...registration }),
    'project'
  );
}

/** Принять приглашение со своей учётной записью; возвращает id проекта */
export function joinByLink(token: string): Promise<string> {
  return getResponseField(
    sendLinkRequest('access-links/join', { token }),
    'project'
  );
}

/** Задать новый пароль по ссылке; возвращает логин */
export function setPasswordByLink(
  token: string,
  password: string
): Promise<string> {
  return getResponseField(
    sendLinkRequest('access-links/password', { token, password }),
    'username'
  );
}
