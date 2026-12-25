import type { ChangeEvent, FormEvent } from 'react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { PeopleKind, useProjectPeople } from '@/entities/project';
import { createTask } from '@/entities/task';
import { useMentions } from '@/features/mentions';
import { getErrorText, pb, queryKeys } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import {
  convertDayToPbDate,
  convertPbDateToDay,
  getDateLabel,
  getMentionedIds,
} from '@/shared/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  NewTaskDialogProps,
  UseNewTaskDialogResult,
} from '../types/new-task';
import { getTaskMediaPatch } from '../utils/task-media';
import { useTaskMedia } from './use-task-media';

/** Срок через столько дней от сегодня */
function getDueInDays(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);

  return convertDayToPbDate(day);
}

/** Окно нового дела: что сделать, срок, кто делает и к чему относится */
export function useNewTaskDialog({
  projectId,
  media: initialMedia,
  onClose,
  onCreated,
}: NewTaskDialogProps): UseNewTaskDialogResult {
  const client = useQueryClient();
  const meId = useMe()?.id ?? '';
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [assignees, setAssignees] = useState<string[]>([meId]);
  const media = useTaskMedia(projectId, initialMedia);
  const [mediaValue, setMediaValue] = useState(media.value);
  const people = useProjectPeople(projectId, PeopleKind.Active);
  const workers = useProjectPeople(projectId, PeopleKind.Workers);
  const mentions = useMentions({
    ref: inputRef,
    value: title,
    setValue: setTitle,
    people,
  });
  const today = getDueInDays(0);
  const tomorrow = getDueInDays(1);
  const isToday = due === today;
  const isTomorrow = due === tomorrow;
  const isCustomDate = Boolean(due) && !isToday && !isTomorrow;

  const add = useMutation({
    mutationFn: () =>
      createTask(pb, {
        project: projectId,
        title,
        author: meId,
        due,
        // упомянутые в названии тоже делают
        assignees: [
          ...new Set([...assignees, ...getMentionedIds(title, workers)]),
        ],
        ...getTaskMediaPatch(mediaValue),
      }),
    onSuccess: async (task) => {
      await client.invalidateQueries({
        queryKey: queryKeys.tasks.ofProject(projectId),
      });
      onCreated?.(task);
      onClose();
    },
    onError: (error) => {
      toast.error(
        getErrorText(error, 'Дело не добавлено: проверьте соединение')
      );
    },
  });
  const isSubmitDisabled = !title.trim() || add.isPending;

  const onOpenChange = (isOpen: boolean): void => {
    if (!isOpen && !add.isPending) {
      onClose();
    }
  };
  const onTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setTitle(event.target.value);
  };
  const onTodayClick = (): void => {
    setDue(today);
  };
  const onTomorrowClick = (): void => {
    setDue(tomorrow);
  };
  const onNoDueClick = (): void => {
    setDue('');
  };
  const onDateSelect = (date: Date | undefined): void => {
    setDue(date ? convertDayToPbDate(date) : '');
    setIsDatePickerOpen(false);
  };
  const onSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!isSubmitDisabled) {
      add.mutate();
    }
  };

  return {
    title,
    inputRef,
    mentionsMenu: mentions.menu,
    isToday,
    isTomorrow,
    isCustomDate,
    customDay: convertPbDateToDay(due),
    dateLabel: isCustomDate ? getDateLabel(due) : 'Дата',
    isWithoutDue: !due,
    isDatePickerOpen,
    setIsDatePickerOpen,
    assignees,
    setAssignees,
    mediaValue,
    setMediaValue,
    mediaOptions: media.options,
    hasMedia: media.hasMedia,
    isPending: add.isPending,
    isSubmitDisabled,
    onOpenChange,
    onTitleChange,
    onTitleSelect: mentions.sync,
    onTitleKeyDown: mentions.onKeyDown,
    onTodayClick,
    onTomorrowClick,
    onNoDueClick,
    onDateSelect,
    onSubmit,
  };
}
