import { pb, queryKeys } from '@/shared/api';
import { getField, readChoice, writeChoice } from '@/shared/utils';
import { queryOptions } from '@tanstack/react-query';
import {
  ACCOUNT_STATE_TIMEOUT_MS,
  CLOSED_ACCOUNT_STATES,
  DROPPED_USER_KEY,
} from '../constants/auth';
import { AccountState } from '../types/auth';

/** Запомнить, чью сессию закрыл сервер: экран входа объяснит, если доступ закрыли */
export function rememberDroppedUser(userId: string): void {
  writeChoice(DROPPED_USER_KEY, userId);
}

/** Человек вошёл, вышел сам или входит под другим логином: объяснять больше нечего */
export function forgetDroppedUser(): void {
  writeChoice(DROPPED_USER_KEY, '');
}

/** Чью сессию закрыл сервер; никого - пустая строка */
export function getDroppedUser(): string {
  return readChoice(DROPPED_USER_KEY, (raw) => raw ?? '', '');
}

/** Что с учётной записью (pb_hooks/users.pb.js); без связи сразу ошибка - показывается вход */
export function accountStateQuery(userId: string) {
  return queryOptions({
    queryKey: queryKeys.accountState(userId),
    enabled: Boolean(userId),
    retry: false,
    queryFn: async (): Promise<AccountState> => {
      const response: unknown = await pb.send(
        `/api/bounce/users/${encodeURIComponent(userId)}/state`,
        { signal: AbortSignal.timeout(ACCOUNT_STATE_TIMEOUT_MS) }
      );
      const state = getField(response, 'state');

      return (
        [...CLOSED_ACCOUNT_STATES].find((closed) => closed === state) ??
        AccountState.Active
      );
    },
  });
}
