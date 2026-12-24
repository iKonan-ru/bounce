import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { setPasswordByLink } from '@/features/access-links';
import { dropSession, login, LoginResult } from '@/features/auth';
import { getErrorText } from '@/shared/api';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { NO_CONNECTION } from '../constants/access-link';
import type { UseNewPasswordFormResult } from '../types/access-link';

/** Новый пароль по ссылке и сразу вход; с 2FA - на обычный экран входа за кодом */
export function useNewPasswordForm(token: string): UseNewPasswordFormResult {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: async (): Promise<boolean> => {
      const username = await setPasswordByLink(token, password);
      // на устройстве мог быть вход другого человека: его данные стираются до нового входа
      dropSession();
      const result = await login(username, password).catch(() => undefined);

      return result === LoginResult.Ok;
    },
    onSuccess: async (isSignedIn) => {
      toast.success('Пароль изменён');
      await navigate({ to: isSignedIn ? '/' : '/login', replace: true });
    },
    onError: (cause) => setError(getErrorText(cause, NO_CONNECTION)),
  });

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setError('');
    save.mutate();
  };

  const onPasswordChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setPassword(event.target.value);
  };

  return {
    password,
    error,
    isBusy: save.isPending,
    onPasswordChange,
    onFormSubmit,
  };
}
