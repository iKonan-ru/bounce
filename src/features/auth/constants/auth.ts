import { DAY_MS, MINUTE_MS, SECOND_MS } from '@/shared/constants';
import type { AuthErrorCode } from '../types/auth';
import { AccountState, LoginResult } from '../types/auth';

/** Отказ входа с причиной из хуков (data.code.code): 2FA (pb_hooks/totp.pb.js) или заблокированная учётная запись (pb_hooks/users.pb.js) */
export const AUTH_ERROR_CODES: readonly AuthErrorCode[] = [
  LoginResult.TotpRequired,
  LoginResult.TotpInvalid,
  LoginResult.UserDisabled,
];

/** Ответы, которыми сервер отказывает в сессии: токен отозван, истёк или учётной записи больше нет */
export const SESSION_REJECTED_STATUSES: ReadonlySet<number> = new Set([
  401, 403,
]);

/** Открытое приложение продлевает сессию не чаще раза в сутки */
export const SESSION_REFRESH_INTERVAL_MS = DAY_MS;

/** Как часто открытое приложение проверяет, не пора ли продлить сессию */
export const SESSION_CHECK_INTERVAL_MS = 60 * MINUTE_MS;

/** Ключ в localStorage: чья сессия закрылась не по желанию человека */
export const DROPPED_USER_KEY = 'bounce.dropped-user';

/** Сколько ждать ответа о состоянии учётной записи, прежде чем показать вход */
export const ACCOUNT_STATE_TIMEOUT_MS = 5 * SECOND_MS;

/** Состояния учётной записи, при которых войти нельзя */
export const CLOSED_ACCOUNT_STATES: ReadonlySet<AccountState> = new Set([
  AccountState.Blocked,
  AccountState.Deleted,
]);
