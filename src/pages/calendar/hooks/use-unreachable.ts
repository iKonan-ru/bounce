import { unreachableQuery } from '@/entities/event';
import { PeopleKind, useProjectPeople } from '@/entities/project';
import { useQuery } from '@tanstack/react-query';
import type {
  UnreachableNoteProps,
  UseUnreachableResult,
} from '../types/reminders';

/** Участники события, у которых уведомления не включены ни на одном устройстве */
export function useUnreachable({
  projectId,
  isEveryone,
  participants,
}: UnreachableNoteProps): UseUnreachableResult {
  const people = useProjectPeople(projectId, PeopleKind.Active);
  const unreachable = useQuery(unreachableQuery(projectId));

  return people.filter(
    (user) =>
      unreachable.data?.includes(user.id) &&
      (isEveryone || participants.includes(user.id))
  );
}
