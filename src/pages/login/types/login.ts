import type { ChangeEvent, FormEvent } from 'react';
import type { AccountState } from '@/features/auth';

/** Шаг входа */
export enum LoginStep {
  /** Логин и пароль */
  Password = 'password',
  /** Код 2FA */
  Code = 'code',
}

/** Пропсы полей логина и пароля */
export interface PasswordFieldsProps {
  username: string;
  password: string;
  onUsernameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** Пропсы поля кода 2FA */
export interface CodeFieldProps {
  code: string;
  onCodeChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** Тексты экрана закрытого доступа */
export interface AccessClosedText {
  title: string;
  text: string;
}

/** Учётные записи, в которые войти нельзя */
export type ClosedAccountState = AccountState.Blocked | AccountState.Deleted;

/** Пропсы экрана закрытого доступа */
export interface AccessClosedProps {
  state: ClosedAccountState;
  onOtherLoginClick: () => void;
}

/** Закрыли ли доступ человеку, чья сессия кончилась */
export interface UseClosedAccountResult {
  /** Причина ещё выясняется */
  isPending: boolean;
  /** Доступ закрыт; undefined - можно входить */
  closedState: ClosedAccountState | undefined;
  onBlocked: () => void;
  onOtherLoginClick: () => void;
}

/** Состояние и действия экрана входа */
export interface UseLoginPageResult {
  /** Уже вошёл: экран входа не нужен */
  isLoggedIn: boolean;
  account: UseClosedAccountResult;
  username: string;
  password: string;
  code: string;
  isCodeStep: boolean;
  error: string;
  isBusy: boolean;
  onUsernameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onCodeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => Promise<void>;
  onOtherLoginClick: () => void;
}
