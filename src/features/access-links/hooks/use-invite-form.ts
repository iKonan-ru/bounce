import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { MemberRole } from '@/entities/project';
import { ProjectRole, UPLOAD_CHOICE_ROLES } from '@/entities/project';
import { getErrorText, queryKeys } from '@/shared/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createInvite } from '../api/access-links';
import type { UseInviteFormResult } from '../types/access-links';
import { getLinkUrl } from '../utils/link-url';

/** Новое приглашение: имя, доступ и готовая ссылка */
export function useInviteForm(projectId: string): UseInviteFormResult {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [role, setRole] = useState<MemberRole>(ProjectRole.Commenter);
  const [canUpload, setCanUpload] = useState(false);
  const create = useMutation({
    mutationFn: () =>
      createInvite(projectId, { name: name.trim(), role, canUpload }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.invites(projectId),
      }),
    onError: (error) => toast.error(getErrorText(error, 'Ссылка не создана')),
  });
  const isSubmitDisabled = name.trim() === '' || create.isPending;

  const onNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setName(event.target.value);
  };

  const onRoleChange = (nextRole: MemberRole): void => {
    setRole(nextRole);
    // как и при смене роли участника (pb_hooks/lib/roles.js)
    setCanUpload(nextRole === ProjectRole.Contributor);
  };

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!isSubmitDisabled) {
      create.mutate();
    }
  };

  return {
    name,
    role,
    canUpload,
    url: create.data ? getLinkUrl(create.data) : '',
    hasUploadChoice: UPLOAD_CHOICE_ROLES.has(role),
    isSubmitDisabled,
    onNameChange,
    onRoleChange,
    onUploadChange: setCanUpload,
    onFormSubmit,
  };
}
