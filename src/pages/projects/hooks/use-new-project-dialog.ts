import type { FormEvent, ChangeEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import type {
  MemberRole,
  Roles,
  Project,
  ProjectDirection,
} from '@/entities/project';
import { createProject } from '@/entities/project';
import { getRolesWithMember } from '@/features/project-members';
import { pb, queryKeys } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type {
  NewProjectDialogProps,
  UseNewProjectDialogResult,
} from '../types/projects';

/** Название и участники нового проекта; после создания - переход в проект */
export function useNewProjectDialog(
  onOpenChange: NewProjectDialogProps['onOpenChange']
): UseNewProjectDialogResult {
  const me = useMe();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [isReleaseEnabled, setIsReleaseEnabled] = useState(false);
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<Roles>({});
  const [directions, setDirections] = useState<ProjectDirection[]>([]);

  const create = useMutation({
    mutationFn: (): Promise<Project> => {
      if (!me) {
        throw new Error('нет входа');
      }

      return createProject(pb, {
        name,
        owner: me.id,
        roles,
        directions,
        isReleaseEnabled,
      });
    },
    onSuccess: async (project) => {
      await client.invalidateQueries({ queryKey: queryKeys.projects.all });
      setName('');
      setRoles({});
      setDirections([]);
      setIsReleaseEnabled(false);
      await navigate({
        to: '/p/$projectId',
        params: { projectId: project.id },
      });
    },
    onError: () => {
      toast.error('Проект не создан: проверьте соединение');
    },
  });

  const hasName = name.trim() !== '';
  const hasDirections = directions.length > 0;
  const isSubmitDisabled = !hasName || !hasDirections || create.isPending;

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!isSubmitDisabled) {
      create.mutate();
    }
  };

  const onNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setName(event.target.value);
  };

  const onRoleChange = (userId: string, role: MemberRole | null): void => {
    setRoles((current) => getRolesWithMember(current, userId, role));
  };

  const onCancelClick = (): void => {
    onOpenChange(false);
  };

  const onReleaseChange = (checked: boolean | 'indeterminate'): void => {
    setIsReleaseEnabled(checked === true);
  };

  return {
    isReleaseEnabled,
    onReleaseChange,
    ownerId: me?.id,
    name,
    roles,
    onRoleChange,
    directions,
    setDirections,
    isCreating: create.isPending,
    isSubmitDisabled,
    onNameChange,
    onFormSubmit,
    onCancelClick,
  };
}
