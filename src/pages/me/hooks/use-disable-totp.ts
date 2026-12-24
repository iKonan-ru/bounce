import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { disableTotp } from '@/features/auth';
import { useMutation } from '@tanstack/react-query';
import { NON_DIGIT_RE, TOTP_CODE_LENGTH } from '../constants/me';
import type { UseDisableTotpResult } from '../types/me';

/** Отключение необязательной 2FA кодом из приложения */
export function useDisableTotp(): UseDisableTotpResult {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const onOpenChange = (isNextOpen: boolean): void => {
    setIsOpen(isNextOpen);
    setCode('');
    setError('');
  };

  const disable = useMutation({
    mutationFn: () => disableTotp(code),
    onSuccess: (isDisabled) => {
      if (isDisabled) {
        toast.success('2FA отключена');
        onOpenChange(false);

        return;
      }

      setCode('');
      setError('Код не подошёл. Введите текущий код из приложения.');
    },
    onError: () => setError('Сервер не отвечает. Проверьте соединение.'),
  });

  const onOpenClick = (): void => {
    onOpenChange(true);
  };

  const onCodeChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setCode(event.target.value.replace(NON_DIGIT_RE, ''));
  };

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setError('');
    disable.mutate();
  };

  return {
    isOpen,
    code,
    error,
    isSubmitDisabled: code.length !== TOTP_CODE_LENGTH || disable.isPending,
    onOpenClick,
    onOpenChange,
    onCodeChange,
    onFormSubmit,
  };
}
