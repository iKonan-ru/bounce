import {
  Collections,
  getCollection,
  getProjectFilter,
  pb,
  queryKeys,
} from '@/shared/api';
import { queryOptions } from '@tanstack/react-query';
import type { CalendarEvent } from '../types/event';
import { getUnreachableUsers } from './events';

/** Все события проекта: повторы хранятся одной записью, поэтому их немного */
export function eventsQuery(projectId: string) {
  return queryOptions({
    queryKey: queryKeys.events.ofProject(projectId),
    queryFn: () =>
      getCollection(pb, Collections.Events).getFullList<CalendarEvent>({
        filter: getProjectFilter(projectId),
        sort: 'day',
      }),
  });
}

/** До кого в проекте уведомления не дойдут; отвечает только тем, кто ведёт события */
export function unreachableQuery(projectId: string) {
  return queryOptions({
    queryKey: queryKeys.unreachable(projectId),
    queryFn: () => getUnreachableUsers(pb, projectId),
  });
}
