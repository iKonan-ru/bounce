import type { AuthRecord } from 'pocketbase';
import { ClientResponseError } from 'pocketbase';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  dropForeignDrafts,
  dropForeignVoiceDrafts,
  flushOutbox,
  startOutbox,
} from '@/entities/note';
import { dropSession, startSessionRefresh } from '@/features/auth';
import { startOfflineSync } from '@/features/offline-sync';
import { initTheme } from '@/features/theme';
import {
  persister,
  pb,
  clearOfflineData,
  getKeyRoot,
  refreshNoteAccess,
  syncPush,
} from '@/shared/api';
import { CACHE_MAX_AGE, CACHE_BUSTER, SECRET_ROOTS } from '@/shared/constants';
import type { Query, QueryCacheNotifyEvent } from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { RouterProvider } from '@tanstack/react-router';
import { router } from './routes/router';
import './styles/index.css';
import { Toaster } from './ui/sonner';
import { watchKeyboard } from './utils/keyboard';
import { watchNotificationClicks } from './utils/notifications';
import { startUpdates } from './utils/update';

/** Сколько данные запроса считаются свежими и не перечитываются */
const STALE_TIME_MS = 30_000;

/** Сколько раз повторить запрос после сбоя сети или сервера */
const MAX_QUERY_RETRIES = 2;

/** С этого статуса начинаются отказы PocketBase (4xx) */
const CLIENT_ERROR_FIRST_STATUS = 400;

/** С этого статуса начинаются сбои сервера (5xx) */
const SERVER_ERROR_FIRST_STATUS = 500;

/** Статус ответа "сессия недействительна" */
const UNAUTHORIZED_STATUS = 401;

/** Id элемента, в который монтируется приложение */
const ROOT_ELEMENT_ID = 'root';

/** Ответ PocketBase с отказом 4xx: повтор запроса его не изменит */
function checkIsClientError(error: Error): boolean {
  if (!(error instanceof ClientResponseError)) {
    return false;
  }

  const isAboveMin = error.status >= CLIENT_ERROR_FIRST_STATUS;
  const isBelowMax = error.status < SERVER_ERROR_FIRST_STATUS;

  return isAboveMin && isBelowMax;
}

/** Повторять ли запрос: только сбои сети и 5xx, не больше MAX_QUERY_RETRIES раз */
function checkShouldRetry(failureCount: number, error: Error): boolean {
  if (checkIsClientError(error)) {
    return false;
  }

  return failureCount < MAX_QUERY_RETRIES;
}

/** В кэш устройства - только загруженное и без секретов: ключа 2FA и одноразовых ссылок */
function checkIsPersisted(query: Query): boolean {
  const isSecret = SECRET_ROOTS.has(getKeyRoot(query.queryKey));

  return query.state.status === 'success' && !isSecret;
}

/** Id вошедшего пользователя; без действующей сессии - пустая строка */
function getSignedInId(hasSession: boolean, record: AuthRecord): string {
  if (!hasSession) {
    return '';
  }

  return record?.id ?? '';
}

initTheme();

watchKeyboard();

watchNotificationClicks(router);

/** Клиент запросов приложения */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME_MS,
      /** Данные из кэша устройства живут, пока не истёк его срок (без сети - последние загруженные) */
      gcTime: CACHE_MAX_AGE,
      networkMode: 'offlineFirst',
      /** 4xx - ответ PocketBase, повтор его не изменит; повторяем только сбои сети и 5xx */
      retry: checkShouldRetry,
    },
    /** Без сети правка сразу сообщает об ошибке, а не ждёт молча */
    mutations: { networkMode: 'always' },
  },
});

/** Настройки сохранения кэша запросов на устройстве */
const PERSIST_OPTIONS: PersistQueryClientProviderProps['persistOptions'] = {
  persister,
  maxAge: CACHE_MAX_AGE,
  buster: CACHE_BUSTER,
  dehydrateOptions: { shouldDehydrateQuery: checkIsPersisted },
};

// сессию отозвали: снова вход (черновики заметок остаются до входа)
queryClient.getQueryCache().subscribe((event: QueryCacheNotifyEvent): void => {
  const error = event.query.state.error;
  const isUnauthorized =
    error instanceof ClientResponseError &&
    error.status === UNAUTHORIZED_STATUS;

  if (isUnauthorized) {
    dropSession();
  }
});

/** Id вошедшего пользователя: по нему видно, что вошёл другой человек */
let signedInId = getSignedInId(pb.authStore.isValid, pb.authStore.record);

// Выход или потерянная сессия: данные и картинки прежнего пользователя стираются с устройства.
// Вход: чужие черновики стираются, свои уходят на сервер. Продление токена того же человека
// (тоже событие authStore) ничего не меняет.
pb.authStore.onChange((token, record): void => {
  const userId = getSignedInId(Boolean(token), record);

  // и при продлении токена: после смены пароля сервер забывает устройства
  if (userId) {
    void syncPush(userId).catch(console.error);
  }

  if (userId === signedInId) {
    return;
  }

  signedInId = userId;

  if (!userId) {
    void clearOfflineData(queryClient);

    return;
  }

  void dropForeignVoiceDrafts(userId).catch(console.error);
  void dropForeignDrafts(userId).then(() => flushOutbox(queryClient));
});

startOutbox(queryClient, startSessionRefresh());

startOfflineSync(queryClient);

// новая версия ставится в фоне и включается через 5 секунд после плашки или по кнопке
if (import.meta.env.PROD) {
  startUpdates();
}

/** Кэш устройства показан: сразу же перечитываем его с сервера */
const onCacheRestoreSuccess = async (): Promise<void> => {
  await refreshNoteAccess(queryClient);
  await queryClient.invalidateQueries();
};

/** Элемент, в который монтируется приложение */
const rootElement = document.getElementById(ROOT_ELEMENT_ID);

if (!rootElement) {
  throw new Error('нет #root');
}

createRoot(rootElement).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={PERSIST_OPTIONS}
      // кэш устройства показывается сразу, но сразу же и перечитывается с сервера: он мог
      // отстать (сохраняется раз в секунду, правки соавторов приходили без нас)
      onSuccess={onCacheRestoreSuccess}
    >
      <RouterProvider router={router} />
      <Toaster position="top-center" />
    </PersistQueryClientProvider>
  </StrictMode>
);
