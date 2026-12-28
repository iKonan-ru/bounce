import { useState } from 'react';
import { toast } from 'sonner';
import { ChangeScope, changeSeries, deleteEvent } from '@/entities/event';
import { useProjectPeople } from '@/entities/project';
import { getErrorText, pb, queryKeys } from '@/shared/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { EventDialogProps, UseEventDialogResult } from '../types/calendar';

/** Окно события: кто участвует и удаление, у повторяющегося - с выбором дней */
export function useEventDialog({
  projectId,
  occurrence,
  onClose,
}: Pick<
  EventDialogProps,
  'projectId' | 'occurrence' | 'onClose'
>): UseEventDialogResult {
  const { event, seriesDay } = occurrence;
  const client = useQueryClient();
  const people = useProjectPeople(projectId);
  const [isConfirming, setIsConfirming] = useState(false);
  const participants = event.everyone
    ? people
    : people.filter((user) => event.participants.includes(user.id));

  const remove = useMutation({
    mutationFn: (scope: ChangeScope): Promise<unknown> =>
      event.repeat
        ? changeSeries(pb, event.id, seriesDay, scope, null)
        : deleteEvent(pb, event.id),
    onSuccess: async () => {
      onClose();
      await client.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (error) => {
      toast.error(
        getErrorText(error, 'Событие не удалено: проверьте соединение')
      );
    },
  });

  return {
    participants,
    participantsLabel: event.everyone
      ? 'Все в проекте'
      : participants.map((user) => user.name).join(', ') || 'Никто',
    isDeleting: remove.isPending,
    isConfirming,
    setIsConfirming,
    onDeleteClick: () => setIsConfirming(true),
    onDeleteConfirm: () => remove.mutate(ChangeScope.One),
    onScopeSelect: (scope) => remove.mutate(scope),
  };
}
