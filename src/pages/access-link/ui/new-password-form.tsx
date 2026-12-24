import type { ReactNode } from 'react';
import { Button, Input, Label } from '@/shared/ui';
import { PASSWORD_MIN_LENGTH } from '../constants/access-link';
import { useNewPasswordForm } from '../hooks/use-new-password-form';
import type { NewPasswordProps } from '../types/access-link';

/** Новый пароль; логин виден, чтобы его запомнил и человек, и менеджер паролей */
export function NewPasswordForm({ token, view }: NewPasswordProps): ReactNode {
  const form = useNewPasswordForm(token);

  return (
    <form onSubmit={form.onFormSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="username">Логин</Label>
        <Input
          id="username"
          autoComplete="username"
          readOnly
          value={view.username}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Новый пароль, не короче 8 символов</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          required
          value={form.password}
          onChange={form.onPasswordChange}
        />
      </div>
      {form.error && <p className="text-sm text-led-red">{form.error}</p>}
      <Button type="submit" size="lg" disabled={form.isBusy} className="mt-2">
        Сохранить и войти
      </Button>
    </form>
  );
}
