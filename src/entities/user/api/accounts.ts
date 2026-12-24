import { pb, queryKeys } from '@/shared/api';
import type { AbstractObject } from '@/shared/types';
import { queryOptions } from '@tanstack/react-query';
import type {
  OwnProjects,
  ProjectChoices,
  UserRemoval,
} from '../types/accounts';

/** Запрос к маршрутам учётной записи (pb_hooks/accounts.pb.js) */
function sendAccountRequest<Result>(
  userId: string,
  action: string,
  body: AbstractObject = {}
): Promise<Result> {
  const path = `/api/bounce/users/${encodeURIComponent(userId)}/${action}`;

  return pb.send<Result>(path, { method: 'POST', body });
}

/** Свои проекты человека: перед удалением их нужно передать или удалить */
export function ownProjectsQuery(userId: string) {
  return queryOptions({
    queryKey: queryKeys.users.ownProjects(userId),
    queryFn: () => sendAccountRequest<OwnProjects>(userId, 'projects'),
    staleTime: 0,
    gcTime: 0,
  });
}

/** Закрыть человеку вход; проекты можно сразу передать */
export function blockUser(
  userId: string,
  projects: ProjectChoices
): Promise<unknown> {
  return sendAccountRequest(userId, 'block', { projects });
}

/** Удалить учётную запись насовсем */
export function removeUser(
  userId: string,
  { projects, shouldDeleteNotes }: UserRemoval
): Promise<unknown> {
  return sendAccountRequest(userId, 'remove', {
    projects,
    delete_notes: shouldDeleteNotes,
  });
}
