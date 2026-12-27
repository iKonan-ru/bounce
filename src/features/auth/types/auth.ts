/** Чем кончилась попытка входа */
export enum LoginResult {
  /** Вход выполнен */
  Ok = 'ok',
  /** Нужен код 2FA */
  TotpRequired = 'totp_required',
  /** Неверный код 2FA */
  TotpInvalid = 'totp_invalid',
  /** Учётная запись заблокирована */
  UserDisabled = 'user_disabled',
  /** Неверный логин или пароль */
  BadCredentials = 'bad_credentials',
}

/** Что с учётной записью, сессия которой закрылась */
export enum AccountState {
  /** Действует: можно войти снова */
  Active = 'active',
  /** Заблокирована администратором */
  Blocked = 'blocked',
  /** Удалена */
  Deleted = 'deleted',
}

/** Код отказа входа */
export type AuthErrorCode =
  LoginResult.TotpRequired | LoginResult.TotpInvalid | LoginResult.UserDisabled;

/** Ключ 2FA для приложения-аутентификатора */
export interface TotpSetup {
  secret: string;
  uri: string;
}
