import { Collections, getCollection, pb, queryKeys } from '@/shared/api';
import { checkHasStringField } from '@/shared/utils';
import { queryOptions } from '@tanstack/react-query';
import type { AiConnection, AiRequest } from '../types/ai-connections';

/** Запрос к маршрутам подключений (pb_hooks/ai.pb.js); ответ - одно строковое поле */
async function sendRequest<Field extends string>(
  path: string,
  body: Record<string, string>,
  field: Field
): Promise<string> {
  const response: unknown = await pb.send(`/api/bounce/ai/${path}`, {
    method: 'POST',
    body,
  });

  if (!checkHasStringField(response, field)) {
    throw new Error('неожиданный ответ сервера');
  }

  return response[field];
}

/** Свои подключения ИИ, новые первыми */
export const aiConnectionsQuery = queryOptions({
  queryKey: queryKeys.aiConnections,
  queryFn: () =>
    getCollection(pb, Collections.AiConnections).getFullList<AiConnection>({
      sort: '-created',
    }),
});

/** Отключить: приложение теряет доступ сразу */
export function disconnectAi(id: string): Promise<boolean> {
  return getCollection(pb, Collections.AiConnections).delete(id);
}

/** Новый ключ; сервер показывает его один раз */
export function createAiKey(name: string): Promise<string> {
  return sendRequest('keys', { name }, 'key');
}

/** Кто просит доступ */
export function aiRequestQuery(request: string) {
  return queryOptions({
    queryKey: queryKeys.aiRequest(request),
    queryFn: () =>
      pb.send<AiRequest>('/api/bounce/ai/oauth/view', {
        method: 'POST',
        body: { request },
      }),
    enabled: request !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
}

/** Разрешить доступ; возвращает адрес, по которому приложение ИИ продолжит */
export function approveAiRequest(request: string): Promise<string> {
  return sendRequest('oauth/approve', { request }, 'url');
}
