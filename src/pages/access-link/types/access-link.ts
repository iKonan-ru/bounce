import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import type { InviteView, PasswordView } from '@/features/access-links';
import type { Me } from '@/shared/types';

/** Пропсы каркаса страницы */
export interface LinkLayoutProps {
  title: string;
  children: ReactNode;
}

/** Пропсы приглашения: ключ ссылки и что она открывает */
export interface InviteProps {
  token: string;
  invite: InviteView;
}

/** Пропсы вступления со своей учётной записью */
export interface JoinProps {
  token: string;
  me: Me;
}

/** Пропсы нового пароля */
export interface NewPasswordProps {
  token: string;
  view: PasswordView;
}

/** Состояние и действия формы регистрации */
export interface UseRegisterFormResult {
  name: string;
  username: string;
  password: string;
  error: string;
  isBusy: boolean;
  onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onUsernameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => void;
  onLoginClick: () => void;
}

/** Состояние и действия формы нового пароля */
export interface UseNewPasswordFormResult {
  password: string;
  error: string;
  isBusy: boolean;
  onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => void;
}
