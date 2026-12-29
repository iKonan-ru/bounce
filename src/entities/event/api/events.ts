import type PocketBase from 'pocketbase';
import { Collections, getCollection } from '@/shared/api';
import type {
  CalendarEvent,
  ChangeScope,
  EventFields,
  NewEvent,
} from '../types/event';

/** Создать событие */
export function createEvent(
  client: PocketBase,
  input: NewEvent
): Promise<CalendarEvent> {
  return getCollection(client, Collections.Events).create<CalendarEvent>(input);
}

/** Изменить событие без повтора */
export function updateEvent(
  client: PocketBase,
  id: string,
  fields: EventFields
): Promise<CalendarEvent> {
  return getCollection(client, Collections.Events).update<CalendarEvent>(
    id,
    fields
  );
}

/** Удалить событие без повтора */
export function deleteEvent(client: PocketBase, id: string): Promise<boolean> {
  return getCollection(client, Collections.Events).delete(id);
}

/**
 * Изменить повторяющееся событие в выбранный день или с него и дальше; null - удалить
 *
 * Обе половины серии сервер записывает вместе (pb_hooks/lib/events.js)
 */
export function changeSeries(
  client: PocketBase,
  id: string,
  day: string,
  scope: ChangeScope,
  fields: EventFields | null
): Promise<unknown> {
  return client.send(`/api/bounce/events/${encodeURIComponent(id)}/change`, {
    method: 'POST',
    body: { day, scope, event: fields },
  });
}

/** Напоминать ли мне об этом событии: каждый решает за себя, даже с доступом на просмотр */
export function muteEvent(
  client: PocketBase,
  id: string,
  isMuted: boolean
): Promise<unknown> {
  return client.send(`/api/bounce/events/${encodeURIComponent(id)}/mute`, {
    method: 'POST',
    body: { muted: isMuted },
  });
}

/** Люди проекта, у которых уведомления не включены ни на одном устройстве */
export async function getUnreachableUsers(
  client: PocketBase,
  projectId: string
): Promise<string[]> {
  const { users } = await client.send<{ users: string[] }>(
    `/api/bounce/projects/${encodeURIComponent(projectId)}/unreachable`,
    {}
  );

  return users;
}
