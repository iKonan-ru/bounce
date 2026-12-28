import {
  Collections,
  getCollection,
  getProjectFilter,
  pb,
  queryKeys,
} from '@/shared/api';
import { queryOptions } from '@tanstack/react-query';
import type { CalendarEvent } from '../types/event';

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
