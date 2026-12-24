import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { registerByLink } from '@/features/access-links';
import { login } from '@/features/auth';
import { getErrorText } from '@/shared/api';
import { setReturn } from '@/shared/utils';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  NO_CONNECTION,
  USERNAME_RE,
  WHITESPACE_RE,
} from '../constants/access-link';
import type { InviteProps, UseRegisterFormResult } from '../types/access-link';

/** Новая учётная запись по приглашению и сразу вход в проект */
export function useRegisterForm({
  token,
  invite,
}: InviteProps): UseRegisterFormResult {
  const navigate = useNavigate();
  const [name, setName] = useState(invite.name);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const register = useMutation({
    mutationFn: async (): Promise<string> => {
      const projectId = await registerByLink(token, {
        name: name.trim(),
        username,
        password,
      });
      // учётная запись уже есть: если вход не удался, человек войдёт на обычном экране
      await login(username, password).catch(() => undefined);

      return projectId;
    },
    onSuccess: (projectId) =>
      navigate({
        to: '/p/$projectId',
        params: { projectId },
        replace: true,
      }),
    onError: (cause) => setError(getErrorText(cause, NO_CONNECTION)),
  });

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!USERNAME_RE.test(username)) {
      setError('Логин - от 3 знаков: латиница, цифры, точка, дефис.');

      return;
    }

    setError('');
    register.mutate();
  };

  const onNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setName(event.target.value);
  };

  const onUsernameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setUsername(event.target.value.toLowerCase().replace(WHITESPACE_RE, ''));
  };

  const onPasswordChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setPassword(event.target.value);
  };

  const onLoginClick = (): void => {
    setReturn(window.location.pathname + window.location.hash);
    void navigate({ to: '/login' });
  };

  return {
    name,
    username,
    password,
    error,
    isBusy: register.isPending,
    onNameChange,
    onUsernameChange,
    onPasswordChange,
    onFormSubmit,
    onLoginClick,
  };
}
