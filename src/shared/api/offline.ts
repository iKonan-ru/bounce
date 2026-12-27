// Данные приложения остаются на устройстве (IndexedDB): без сети открываются последние
// загруженные проекты, песни и заметки. Картинки и прослушанное аудио кэширует service worker
// (vite.config.ts, shared/api/audio-cache.ts).
import { createStore, get, set, del } from 'idb-keyval';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query, QueryClient } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { AUDIO_CACHE } from '../constants/audio-cache';
import { NOTE_ACCESS_CACHE } from '../constants/note-access';
import {
  PERSISTER_KEY,
  PERSIST_THROTTLE_MS,
  FILES_CACHE,
} from '../constants/offline';
import { SECRET_ROOTS } from '../constants/query-keys';
import { stopKeepingAudio } from './audio-cache';
import { checkIsServerUnavailable } from './errors';
import { getKeyRoot } from './query-keys';

/** Хранилище кэша запросов в IndexedDB */
const cacheStore = createStore('bounce-cache', 'queries');

/**
 * В кэш устройства - только загруженное и без секретов: ключа 2FA и одноразовых ссылок
 *
 * Не перечиталось из-за связи - прежние данные остаются: иначе первый же запуск без сети стёр бы
 * всё сохранённое. Отказ сервера (4xx) - доступа больше нет, такие данные не сохраняются
 */
export function checkIsPersisted(query: Query): boolean {
  const isSecret = SECRET_ROOTS.has(getKeyRoot(query.queryKey));

  const { status, data, error } = query.state;
  const isKept = data !== undefined && checkIsServerUnavailable(error);

  return (status === 'success' || isKept) && !isSecret;
}

/**
 * Кэш запросов строкой
 *
 * Данные, которые не удалось перечитать без связи, сохраняются как обычные: ошибка относится к
 * этому запуску, а не к данным
 */
function serializeCache(cache: PersistedClient): string {
  const queries = cache.clientState.queries.map((query) => ({
    ...query,
    state: { ...query.state, status: 'success', error: null },
  }));

  return JSON.stringify({
    ...cache,
    clientState: { ...cache.clientState, queries },
  });
}

/** Запись кэша запросов на устройство */
export const persister = createAsyncStoragePersister({
  key: PERSISTER_KEY,
  throttleTime: PERSIST_THROTTLE_MS,
  serialize: serializeCache,
  storage: {
    getItem: (key) =>
      get<string>(key, cacheStore).then((value) => value ?? null),
    setItem: (key, value: string) => set(key, value, cacheStore),
    removeItem: (key) => del(key, cacheStore),
  },
});

/** Выход: на устройстве не остаётся ни данных, ни картинок, ни аудио прежнего пользователя */
export async function clearOfflineData(client: QueryClient): Promise<void> {
  client.clear();
  await persister.removeClient();
  // идущая загрузка аудио иначе положила бы файл в только что стёртый кэш
  stopKeepingAudio();

  if (typeof caches !== 'undefined') {
    await Promise.all([
      caches.delete(FILES_CACHE),
      caches.delete(AUDIO_CACHE),
      caches.delete(NOTE_ACCESS_CACHE),
    ]);
  }
}

/** Подписка на появление и пропадание сети */
export function subscribe(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);

  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
