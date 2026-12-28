import { toast } from 'sonner';
import {
  Collections,
  getCollection,
  getErrorText,
  pb,
  queryKeys,
} from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import { useIsOnline } from '@/shared/hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CalendarSettingsProps,
  UseCalendarSettingsResult,
} from '../types/calendar-settings';

/** Включить или выключить календарь; события при выключении остаются */
export function useCalendarSettings({
  project,
  isOwner,
}: CalendarSettingsProps): UseCalendarSettingsResult {
  const client = useQueryClient();
  const isOnline = useIsOnline();
  const save = useMutation({
    mutationFn: (isEnabled: boolean) =>
      getCollection(pb, Collections.Projects).update(project.id, {
        calendar_enabled: isEnabled,
      }),
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.projects.all }),
    onError: (error) => toast.error(getErrorText(error, SAVE_FAILED)),
  });

  return {
    isEnabled: save.isPending
      ? save.variables
      : project.calendar_enabled === true,
    isDisabled: !isOwner || save.isPending || !isOnline,
    onChange: (isEnabled) => save.mutate(isEnabled),
  };
}
