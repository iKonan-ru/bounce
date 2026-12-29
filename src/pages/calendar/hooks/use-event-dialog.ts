import { useState } from 'react';
import { toast } from 'sonner';
import {
  ChangeScope,
  changeSeries,
  checkIsMuted,
  deleteEvent,
  getEventReminders,
  getReminderLabel,
  muteEvent,
} from '@/entities/event';
import { useProjectPeople } from '@/entities/project';
import { getErrorText, pb, queryKeys } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { EventDialogProps, UseEventDialogResult } from '../types/calendar';
import { checkIsParticipant } from '../utils/items';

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
  const meId = useMe()?.id ?? '';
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

  const mute = useMutation({
    mutationFn: (isMuted: boolean) => muteEvent(pb, event.id, isMuted),
    // переключатель ждёт новых данных: иначе он на миг вернулся бы назад
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.events.all }),
    onError: (error) => {
      toast.error(getErrorText(error, 'Не сохранено: проверьте соединение'));
    },
  });
  const isMuted = mute.isPending ? mute.variables : checkIsMuted(event, meId);
  const reminders = getEventReminders(event).map((minutes, index) => {
    const label = getReminderLabel(minutes, !event.start_time);

    return index === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1);
  });
  const hasReminders = reminders.length > 0;

  return {
    remindersLabel: reminders.join(', ') || 'Нет',
    hasReminders,
    canMute: hasReminders && checkIsParticipant(event, meId),
    isReminded: !isMuted,
    isMuting: mute.isPending,
    onRemindedChange: (isReminded) => mute.mutate(!isReminded),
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
