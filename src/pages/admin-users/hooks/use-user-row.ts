import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { User } from '@/entities/user';
import { createPasswordLink, getLinkUrl } from '@/features/access-links';
import { resetUserTotp } from '@/features/auth';
import {
  queryKeys,
  getCollection,
  getErrorText,
  pb,
  Collections,
} from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import { useMe } from '@/shared/hooks';
import type { Me } from '@/shared/types';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { PASSWORD_MIN_LENGTH } from '../constants/admin-users';
import type { UseUserRowResult } from '../types/admin-users';
import { UserDialog } from '../types/admin-users';

/** Можно ли выдать ссылку для нового пароля; то же проверяет сервер (lib/access-links.js) */
function checkCanSendPasswordLink(me: Me | null, user: User): boolean {
  if (!me || user.id === me.id || user.disabled) {
    return false;
  }

  const isPrivileged = user.is_admin || user.can_create_projects;
  const isInviter = user.invited_by === me.id && me.canCreateProjects;

  return me.isAdmin || (isInviter && !isPrivileged);
}

/** Действия с учётной записью: пароль, 2FA, блокировка, удаление, право создавать проекты */
export function useUserRow(user: User): UseUserRowResult {
  const me = useMe();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<UserDialog>(UserDialog.None);
  const [password, setPassword] = useState('');
  const isPasswordValid = password.length >= PASSWORD_MIN_LENGTH;

  const handleDialogClose = (): void => {
    setDialog(UserDialog.None);
    setPassword('');
  };

  const refreshUsers = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: queryKeys.users.all });

  const setNewPassword = useMutation({
    mutationFn: () =>
      getCollection(pb, Collections.Users).update(user.id, {
        password,
        passwordConfirm: password,
      }),
    onSuccess: () => {
      toast.success(`Пароль ${user.name} изменён`);
      handleDialogClose();
    },
    onError: () => toast.error('Пароль не изменён'),
  });
  const resetTotp = useMutation({
    mutationFn: () => resetUserTotp(user.id),
    onSuccess: async () => {
      toast.success(`2FA ${user.name} сброшена`);
      handleDialogClose();
      await refreshUsers();
    },
    onError: () => toast.error('2FA не сброшена'),
  });
  const createLink = useMutation({
    mutationFn: () => createPasswordLink(user.id),
    onSuccess: () => {
      setDialog(UserDialog.PasswordLink);
    },
    onError: (error) => toast.error(getErrorText(error, 'Ссылка не создана')),
  });
  const unblock = useMutation({
    mutationFn: () =>
      getCollection(pb, Collections.Users).update(user.id, { disabled: false }),
    onSuccess: async () => {
      toast.success(`${user.name} снова может войти`);
      await refreshUsers();
    },
    onError: () => toast.error(SAVE_FAILED),
  });
  const setCanCreateProjects = useMutation({
    mutationFn: (canCreate: boolean) =>
      getCollection(pb, Collections.Users).update(user.id, {
        can_create_projects: canCreate,
      }),
    onSuccess: refreshUsers,
    onError: () => toast.error(SAVE_FAILED),
  });
  const isBusy = [
    setNewPassword.isPending,
    resetTotp.isPending,
    createLink.isPending,
    setCanCreateProjects.isPending,
    unblock.isPending,
  ].some(Boolean);

  const onCreatorToggleSelect = (): void => {
    setCanCreateProjects.mutate(!user.can_create_projects);
  };

  const onPasswordSelect = (): void => {
    setDialog(UserDialog.Password);
  };

  const onPasswordLinkSelect = (): void => {
    createLink.mutate();
  };

  const onTotpSelect = (): void => {
    setDialog(UserDialog.Totp);
  };

  const onUnblockSelect = (): void => {
    unblock.mutate();
  };

  const onBlockSelect = (): void => {
    setDialog(UserDialog.Block);
  };

  const onDeleteSelect = (): void => {
    setDialog(UserDialog.Delete);
  };

  const onDialogOpenChange = (isOpen: boolean): void => {
    if (!isOpen) {
      handleDialogClose();
    }
  };

  const onPasswordChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setPassword(event.target.value);
  };

  const onPasswordSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    if (isPasswordValid) {
      setNewPassword.mutate();
    }
  };

  const onCancelClick = (): void => {
    handleDialogClose();
  };

  const onTotpResetConfirm = (): void => {
    resetTotp.mutate();
  };

  return {
    dialog,
    password,
    isBusy,
    isPasswordValid,
    canSendPasswordLink: checkCanSendPasswordLink(me, user),
    onCreatorToggleSelect,
    passwordUrl: createLink.data ? getLinkUrl(createLink.data) : '',
    onPasswordSelect,
    onPasswordLinkSelect,
    onTotpSelect,
    onUnblockSelect,
    onBlockSelect,
    onDeleteSelect,
    onDialogClose: handleDialogClose,
    onDialogOpenChange,
    onPasswordChange,
    onPasswordSubmit,
    onCancelClick,
    onTotpResetConfirm,
  };
}
