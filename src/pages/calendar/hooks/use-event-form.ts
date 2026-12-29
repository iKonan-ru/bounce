import { useState } from 'react';
import { toast } from 'sonner';
import type { ChangeScope, Weekday } from '@/entities/event';
import {
  addDays,
  changeSeries,
  createEvent,
  getDaysBetween,
  getDeviceTimezone,
  updateEvent,
} from '@/entities/event';
import { getTimezoneLabel } from '@/entities/video-post';
import { getErrorText, pb, queryKeys } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { getIsoDayKey } from '@/shared/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  EventDraft,
  EventFormDialogProps,
  UseEventFormResult,
} from '../types/event-form';
import {
  addMinutes,
  checkHasWeekdays,
  checkIsRepeatChanged,
  createDraft,
  getDraftFields,
  getDraftWeekdays,
  getDuration,
  getEventDraft,
  getSwitchedReminders,
} from '../utils/event-draft';

/**
 * Форма события: поля сохраняются вместе, а не по одному
 *
 * Иначе вопрос "только этот день или все следующие" возникал бы на каждое поле
 */
export function useEventForm({
  projectId,
  day: initialDay,
  occurrence,
  onClose,
  onSaved,
}: EventFormDialogProps): UseEventFormResult {
  const client = useQueryClient();
  const meId = useMe()?.id ?? '';
  const [initial] = useState<EventDraft>(() =>
    occurrence ? getEventDraft(occurrence) : createDraft(initialDay)
  );
  const [draft, setDraft] = useState(initial);
  const [isChoosingScope, setIsChoosingScope] = useState(false);
  const patch = (fields: Partial<EventDraft>): void => {
    setDraft((current) => ({ ...current, ...fields }));
  };

  const save = useMutation({
    mutationFn: async (scope: ChangeScope | null): Promise<string> => {
      const fields = getDraftFields(draft);

      if (!occurrence) {
        const created = await createEvent(pb, {
          ...fields,
          project: projectId,
          author: meId,
        });

        // повтор мог начаться позже выбранного дня
        return getIsoDayKey(created.day);
      }

      const { event, seriesDay } = occurrence;

      if (scope) {
        await changeSeries(pb, event.id, seriesDay, scope, fields);

        return draft.day;
      }

      return getIsoDayKey((await updateEvent(pb, event.id, fields)).day);
    },
    onSuccess: async (savedDay) => {
      await client.invalidateQueries({
        queryKey: queryKeys.events.ofProject(projectId),
      });
      onSaved(savedDay);
    },
    onError: (error) => {
      setIsChoosingScope(false);
      toast.error(
        getErrorText(error, 'Событие не сохранено: проверьте соединение')
      );
    },
  });

  const { isAllDay, startTime, endTime, timezone } = draft;
  const isSameTime = !isAllDay && Boolean(startTime) && startTime === endTime;
  const hasTime = isAllDay || (Boolean(startTime) && Boolean(endTime));
  const isSubmitDisabled =
    !draft.title.trim() || !hasTime || isSameTime || save.isPending;
  const weekdays = getDraftWeekdays(draft);

  return {
    draft,
    isEditing: Boolean(occurrence),
    weekdays,
    hasWeekdays: checkHasWeekdays(draft),
    isOvernight:
      !isAllDay &&
      Boolean(startTime) &&
      Boolean(endTime) &&
      endTime < startTime,
    isSameTime,
    timezoneLabel:
      isAllDay || timezone === getDeviceTimezone()
        ? ''
        : getTimezoneLabel(timezone, draft.day),
    isPending: save.isPending,
    isSubmitDisabled,
    isChoosingScope,
    isRepeatChanged: checkIsRepeatChanged(initial, draft),
    onTitleChange: (event) => patch({ title: event.target.value }),
    onTextChange: (event) => patch({ text: event.target.value }),
    onAllDayChange: (isChecked) =>
      patch({
        isAllDay: isChecked,
        reminders: getSwitchedReminders(initial, draft, isChecked),
      }),
    onDayChange: (value) => {
      const day = getIsoDayKey(value);
      const length = getDaysBetween(draft.day, draft.endDay);
      patch({
        day,
        endDay: addDays(day, length),
        until: draft.until < day ? '' : draft.until,
      });
    },
    onEndDayChange: (value) => patch({ endDay: getIsoDayKey(value) }),
    onStartTimeChange: (event) => {
      const { value } = event.target;
      patch({
        startTime: value,
        endTime: value ? addMinutes(value, draft.duration) : endTime,
      });
    },
    onEndTimeChange: (event) => {
      const { value } = event.target;
      patch({
        endTime: value,
        duration:
          value && startTime ? getDuration(startTime, value) : draft.duration,
      });
    },
    onRepeatChange: (repeat) => patch({ repeat }),
    onWeekdayToggle: (weekday: Weekday) => {
      const next = weekdays.includes(weekday)
        ? weekdays.filter((chosen) => chosen !== weekday)
        : [...weekdays, weekday];

      // хотя бы один день остаётся
      if (next.length > 0) {
        patch({ weekdays: next, weekdaysDay: draft.day });
      }
    },
    onUntilChange: (value) => patch({ until: getIsoDayKey(value) }),
    onEveryoneSelect: () => patch({ isEveryone: true, participants: [] }),
    onPersonToggle: (userId) => {
      const participants = draft.participants.includes(userId)
        ? draft.participants.filter((id) => id !== userId)
        : [...draft.participants, userId];
      patch({ participants, isEveryone: participants.length === 0 });
    },
    onRemindersChange: (reminders) => patch({ reminders }),
    onSubmit: (event) => {
      event.preventDefault();

      if (isSubmitDisabled) {
        return;
      }

      const isUnchanged =
        JSON.stringify(getDraftFields(draft)) ===
        JSON.stringify(getDraftFields(initial));

      if (occurrence && isUnchanged) {
        onClose();

        return;
      }

      if (occurrence?.event.repeat) {
        setIsChoosingScope(true);

        return;
      }

      save.mutate(null);
    },
    onScopeSelect: (scope) => save.mutate(scope),
    onScopeClose: () => setIsChoosingScope(false),
  };
}
