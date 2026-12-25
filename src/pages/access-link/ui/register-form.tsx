import type { ReactNode } from 'react';
import { Button, Input, Label, PasswordInput } from '@/shared/ui';
import {
  NAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
} from '../constants/access-link';
import { useRegisterForm } from '../hooks/use-register-form';
import type { InviteProps } from '../types/access-link';

/** Имя, логин и пароль нового участника */
export function RegisterForm(props: InviteProps): ReactNode {
  const form = useRegisterForm(props);

  return (
    <form onSubmit={form.onFormSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Имя</Label>
        <Input
          id="name"
          autoComplete="name"
          required
          maxLength={NAME_MAX_LENGTH}
          value={form.name}
          onChange={form.onNameChange}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="username">Логин латиницей</Label>
        <Input
          id="username"
          aria-describedby="username-hint"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={USERNAME_MAX_LENGTH}
          value={form.username}
          onChange={form.onUsernameChange}
        />
        <p id="username-hint" className="text-sm text-dim">
          Не меньше 3 знаков: латинские буквы, цифры, точка, дефис
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Пароль, не короче 8 символов</Label>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          required
          value={form.password}
          onChange={form.onPasswordChange}
        />
      </div>
      {form.error && <p className="text-sm text-led-red">{form.error}</p>}
      <Button type="submit" size="lg" disabled={form.isBusy} className="mt-2">
        Присоединиться
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={form.isBusy}
        onClick={form.onLoginClick}
      >
        У меня уже есть учётная запись
      </Button>
    </form>
  );
}
