import { useState } from 'react';
import { toast } from 'sonner';
import type { Project } from '@/entities/project';
import {
  changeProjectOwner,
  getProjectPeople,
  ProjectRole,
} from '@/entities/project';
import { getErrorText, pb, queryKeys } from '@/shared/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseTransferProjectResult } from '../types/project-settings';

/** Передача проекта участнику с подтверждением */
export function useTransferProject(project: Project): UseTransferProjectResult {
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const options = getProjectPeople(project)
    .filter(({ user, role }) => role !== ProjectRole.Owner && !user.disabled)
    .map(({ user }) => ({ value: user.id, label: user.name }));
  const next =
    options.find((option) => option.value === selectedId) ?? options[0];
  const ownerId = next?.value ?? '';

  const transfer = useMutation({
    mutationFn: () => changeProjectOwner(pb, project.id, ownerId),
    onSuccess: async () => {
      setIsConfirming(false);
      toast.success(`Проект передан: ${next?.label ?? ''}`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
    onError: (error) =>
      toast.error(
        getErrorText(error, 'Проект не передан: проверьте соединение')
      ),
  });

  const onTransferClick = (): void => {
    setIsConfirming(true);
  };

  const onTransferConfirm = (): void => {
    transfer.mutate();
  };

  return {
    options,
    ownerId,
    isConfirming,
    setIsConfirming,
    isTransferring: transfer.isPending,
    onOwnerChange: setSelectedId,
    onTransferClick,
    onTransferConfirm,
  };
}
