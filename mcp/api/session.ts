import { checkHasStringField } from '@/shared/utils';
import type {
  AuthInfo,
  OAuthTokenVerifier,
} from '@modelcontextprotocol/server';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { SCOPE, SESSION_SECONDS, UNAUTHORIZED_STATUS } from '../constants/mcp';
import type { Session } from '../types/mcp';

/** Подключение из ответа PocketBase или из сведений о входе */
export function parseSession(value: unknown): Session {
  const isSession =
    checkHasStringField(value, 'connection') &&
    checkHasStringField(value, 'token') &&
    checkHasStringField(value, 'user');

  if (!isSession) {
    throw new Error('неожиданный ответ PocketBase');
  }

  return { connection: value.connection, token: value.token, user: value.user };
}

/**
 * Проверка ключа или токена в PocketBase (pb_hooks/lib/ai.js) при каждом запросе
 *
 * Ответ не запоминается: отключённое в профиле приложение теряет доступ сразу
 */
export function createVerifier(pocketbaseUrl: string): OAuthTokenVerifier {
  return {
    verifyAccessToken: async (token): Promise<AuthInfo> => {
      const response = await fetch(`${pocketbaseUrl}/api/bounce/ai/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      if (response.status === UNAUTHORIZED_STATUS) {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'Доступ закрыт');
      }

      if (!response.ok) {
        throw new Error(`PocketBase ответил ${response.status}`);
      }

      const session = parseSession(await response.json());

      return {
        token,
        clientId: session.connection,
        scopes: [SCOPE],
        expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
        extra: { session },
      };
    },
  };
}
