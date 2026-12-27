import { ClientResponseError } from 'pocketbase';
import { clearOutbox, clearVoiceDrafts } from '@/entities/note';
import { disconnectPush, getFieldCode, pb, Collections } from '@/shared/api';
import { BAD_REQUEST_STATUS } from '@/shared/constants';
import {
  forgetReturn,
  clearTextDrafts,
  checkHasStringField,
} from '@/shared/utils';
import {
  AUTH_ERROR_CODES,
  SESSION_CHECK_INTERVAL_MS,
  SESSION_REFRESH_INTERVAL_MS,
  SESSION_REJECTED_STATUSES,
} from '../constants/auth';
import type { AuthErrorCode, TotpSetup } from '../types/auth';
import { LoginResult } from '../types/auth';
import { forgetDroppedUser, rememberDroppedUser } from './account-state';

/** Когда сессия продлена в последний раз, мс; 0 - ещё не продлевалась */
let lastRefreshedAt = 0;

/** Код отказа из ответа хуков; другая ошибка - undefined */
function getAuthErrorCode(error: unknown): AuthErrorCode | undefined {
  if (!(error instanceof ClientResponseError)) {
    return undefined;
  }

  const code = getFieldCode(error, 'code');

  return AUTH_ERROR_CODES.find((authCode) => authCode === code);
}

/** Вход по логину, паролю и, если нужен, коду 2FA */
export async function login(
  username: string,
  password: string,
  code?: string
): Promise<LoginResult> {
  try {
    const identity = username.trim().toLowerCase();
    // SDK заменяет тело запроса целиком: логин и пароль передаются в нём же, рядом с кодом
    const options = code ? { body: { identity, password, code } } : {};
    await pb
      .collection(Collections.Users)
      .authWithPassword(identity, password, options);
    forgetDroppedUser();

    return LoginResult.Ok;
  } catch (error) {
    const refusal = getAuthErrorCode(error);

    if (refusal) {
      return refusal;
    }

    const isBadCredentials =
      error instanceof ClientResponseError &&
      error.status === BAD_REQUEST_STATUS;

    if (isBadCredentials) {
      return LoginResult.BadCredentials;
    }

    throw error;
  }
}

/** Явный выход (кнопка): кроме сессии стираются черновики заметок и отключаются уведомления */
export function logout(): void {
  forgetReturn();
  forgetDroppedUser();
  clearTextDrafts();
  void clearOutbox();
  void clearVoiceDrafts().catch(console.error);
  void disconnectPush().catch(console.error);
  pb.authStore.clear();
}

/**
 * Сессия кончилась не по желанию человека (её закрыл сервер, сменился пароль)
 *
 * Черновики остаются и уйдут, когда он войдёт снова (entities/note/store/outbox.ts)
 */
export function dropSession(): void {
  const userId = pb.authStore.record?.id;

  if (userId) {
    rememberDroppedUser(userId);
  }

  pb.authStore.clear();
}

/** Сервер отказал в сессии: токен отозван, истёк или учётной записи больше нет */
function checkIsSessionRejected(error: unknown): boolean {
  if (!(error instanceof ClientResponseError)) {
    return false;
  }

  return SESSION_REJECTED_STATUSES.has(error.status);
}

/**
 * Продлить токен и перечитать запись. Отозванный или истёкший токен - на вход
 *
 * Без сети, при сбое сервера (5xx) или прокси (502 во время выкладки) сессия остаётся: выход
 * стёр бы данные, сохранённые на устройстве для работы без сети
 */
async function refreshAuth(): Promise<void> {
  if (!pb.authStore.isValid) {
    return;
  }

  try {
    await pb.collection(Collections.Users).authRefresh();
    lastRefreshedAt = Date.now();
  } catch (error) {
    if (checkIsSessionRejected(error)) {
      dropSession();
    }
  }
}

/**
 * Продлить сессию сразу, а потом раз в сутки, пока приложение открыто
 *
 * На телефоне оно живёт днями без перезагрузки, а таймеры в фоне стоят, поэтому срок проверяется и
 * при возвращении к нему. Неудачное продление повторяется при следующей проверке. Возвращает
 * первое продление
 */
export function startSessionRefresh(): Promise<void> {
  const refreshIfStale = (): void => {
    if (Date.now() - lastRefreshedAt >= SESSION_REFRESH_INTERVAL_MS) {
      void refreshAuth();
    }
  };
  setInterval(refreshIfStale, SESSION_CHECK_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshIfStale();
    }
  });

  return refreshAuth();
}

/** Получить ключ 2FA для подключения; пока не подтверждён, он один и тот же */
export async function startTotpSetup(): Promise<TotpSetup> {
  const response: unknown = await pb.send('/api/bounce/totp/setup', {
    method: 'POST',
  });
  const hasSecret = checkHasStringField(response, 'secret');

  if (hasSecret && checkHasStringField(response, 'uri')) {
    return { secret: response.secret, uri: response.uri };
  }

  throw new Error('неожиданный ответ сервера');
}

/** Отправить код 2FA и перечитать запись: true - принят, false - неверный */
async function sendTotpCode(
  action: 'enable' | 'disable',
  code: string
): Promise<boolean> {
  try {
    await pb.send(`/api/bounce/totp/${action}`, {
      method: 'POST',
      body: { code },
    });
  } catch (error) {
    if (getAuthErrorCode(error) === LoginResult.TotpInvalid) {
      return false;
    }

    throw error;
  }
  await pb.collection(Collections.Users).authRefresh();

  return true;
}

/** Подключить 2FA: true - включена, false - неверный код */
export function enableTotp(code: string): Promise<boolean> {
  return sendTotpCode('enable', code);
}

/** Отключить необязательную 2FA: true - отключена, false - неверный код */
export function disableTotp(code: string): Promise<boolean> {
  return sendTotpCode('disable', code);
}

/** Главный сбрасывает 2FA пользователю */
export async function resetUserTotp(userId: string): Promise<void> {
  await pb.send(`/api/bounce/users/${encodeURIComponent(userId)}/totp-reset`, {
    method: 'POST',
  });
}
