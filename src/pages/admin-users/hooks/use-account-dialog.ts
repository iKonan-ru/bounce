import { useState } from 'react';
import { toast } from 'sonner';
import type { OwnProject, ProjectChoices, User } from '@/entities/user';
import { blockUser, ownProjectsQuery, removeUser } from '@/entities/user';
import { getErrorText } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import type { MenuOption } from '@/shared/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  BACKUP_REMINDER,
  BLOCK_DESCRIPTION,
  DELETE_PROJECT,
  DELETE_PROJECT_OPTION,
  KEEP_PROJECT,
  KEEP_PROJECT_OPTION,
  REMOVE_DESCRIPTION,
  REMOVE_WITH_NOTES_DESCRIPTION,
} from '../constants/account-dialog';
import type {
  ProjectChoiceView,
  UseAccountDialogResult,
} from '../types/account-dialog';

/** Варианты для проекта: при удалении - участники или удаление, при блокировке - можно не передавать */
function getProjectOptions(
  project: OwnProject,
  isRemoval: boolean
): MenuOption<string>[] {
  const people = project.people.map(({ id, name }) => ({
    value: id,
    label: name,
  }));

  if (isRemoval) {
    return [
      ...people,
      { ...DELETE_PROJECT_OPTION, isSeparated: people.length > 0 },
    ];
  }

  return [KEEP_PROJECT_OPTION, ...people];
}

/** Решения по проектам для сервера */
function getChoices(projects: readonly ProjectChoiceView[]): ProjectChoices {
  return Object.fromEntries(
    projects
      .filter((project) => project.value !== KEEP_PROJECT)
      .map((project) => [
        project.id,
        project.value === DELETE_PROJECT ? null : project.value,
      ])
  );
}

/** Описание удаления: с заметками, которые видят другие, или без них */
function getRemoveDescription(shouldDeleteNotes: boolean): string {
  return shouldDeleteNotes ? REMOVE_WITH_NOTES_DESCRIPTION : REMOVE_DESCRIPTION;
}

/** Блокировка и удаление учётной записи с решением по её проектам */
export function useAccountDialog(
  user: User,
  isRemoval: boolean,
  onClose: () => void
): UseAccountDialogResult {
  const me = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const own = useQuery(ownProjectsQuery(user.id));
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [shouldDeleteNotes, setShouldDeleteNotes] = useState(false);
  const isAdmin = Boolean(me?.isAdmin);

  const projects = (own.data?.projects ?? []).map((project) => {
    const options = getProjectOptions(project, isRemoval);

    return {
      id: project.id,
      name: project.name,
      options,
      value: selected[project.id] ?? options[0]?.value ?? '',
    };
  });

  const apply = useMutation({
    mutationFn: () => {
      const choices = getChoices(projects);

      return isRemoval
        ? removeUser(user.id, { projects: choices, shouldDeleteNotes })
        : blockUser(user.id, choices);
    },
    onSuccess: async () => {
      onClose();

      if (!isRemoval) {
        toast.success(`${user.name}: вход закрыт`);
      } else if (isAdmin) {
        toast.success(`${user.name}: учётная запись удалена`, {
          description: BACKUP_REMINDER,
          action: {
            label: 'К копиям',
            onClick: () => void navigate({ to: '/admin/backup' }),
          },
        });
      } else {
        toast.success(`${user.name}: учётная запись удалена`);
      }

      // меняются проекты, назначения, авторы и сами записи
      await queryClient.invalidateQueries();
    },
    onError: (error) =>
      toast.error(getErrorText(error, 'Не получилось: проверьте соединение')),
  });

  const isForAdmin = Boolean(own.data?.has_projects) && !isAdmin;
  const loadError = own.isError
    ? 'Не получилось проверить проекты. Закройте окно и попробуйте снова.'
    : '';
  const refusal = isForAdmin
    ? 'У человека есть свои проекты. Удалить его может только администратор.'
    : loadError;

  const onProjectChange = (projectId: string, value: string): void => {
    setSelected((current) => ({ ...current, [projectId]: value }));
  };

  const onOpenChange = (isOpen: boolean): void => {
    if (!isOpen) {
      onClose();
    }
  };

  const onConfirm = (): void => {
    apply.mutate();
  };

  return {
    title: `${isRemoval ? 'Удалить' : 'Заблокировать'} пользователя "${user.name}"?`,
    description: isRemoval
      ? getRemoveDescription(shouldDeleteNotes)
      : BLOCK_DESCRIPTION,
    confirmLabel: isRemoval ? 'Удалить навсегда' : 'Заблокировать',
    projects,
    refusal,
    isLoading: own.isPending,
    isBusy: apply.isPending,
    isConfirmDisabled: !own.isSuccess || own.isFetching || isForAdmin,
    shouldDeleteNotes,
    onNotesChange: setShouldDeleteNotes,
    onProjectChange,
    onOpenChange,
    onConfirm,
  };
}
