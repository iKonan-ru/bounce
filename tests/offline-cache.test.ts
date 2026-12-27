// Кэш запросов на устройстве (shared/api/offline.ts): открытие без связи не стирает сохранённое.
import { ClientResponseError } from 'pocketbase';
import { beforeEach, expect, it, vi } from 'vitest';
import { checkIsPersisted, persister } from '@/shared/api';
import { dehydrate, hydrate, QueryClient } from '@tanstack/react-query';

/** Подменённое хранилище устройства */
const stored = vi.hoisted(() => new Map<string, string>());

vi.mock('idb-keyval', () => ({
  createStore: vi.fn(),
  get: (key: string) => Promise.resolve(stored.get(key)),
  set: (key: string, value: string) => {
    stored.set(key, value);

    return Promise.resolve();
  },
  del: (key: string) => {
    stored.delete(key);

    return Promise.resolve();
  },
}));

/** Ключ запроса в тесте */
const KEY = ['projects'];

/** Данные прошлого запуска */
const SAVED = [{ id: 'p1' }];

/** Открыть приложение с сохранёнными данными, получить отказ и снова сохранить кэш */
async function reopen(status: number) {
  const client = new QueryClient();
  client.setQueryData(KEY, SAVED);
  await client
    .fetchQuery({
      queryKey: KEY,
      retry: false,
      queryFn: () => Promise.reject(new ClientResponseError({ status })),
    })
    .catch(() => undefined);
  await persister.persistClient({
    timestamp: Date.now(),
    buster: '',
    clientState: dehydrate(client, { shouldDehydrateQuery: checkIsPersisted }),
  });
  await vi.waitFor(() => expect(stored.size).toBe(1));

  const restored = new QueryClient();
  hydrate(restored, (await persister.restoreClient())?.clientState ?? {});

  return restored.getQueryState(KEY);
}

beforeEach(() => {
  stored.clear();
});

it.each([0, 502])(
  'без ответа сервера (%i) сохранённое остаётся',
  async (status) => {
    expect(await reopen(status)).toMatchObject({
      data: SAVED,
      status: 'success',
      error: null,
    });
  }
);

it('после отказа в доступе данные на устройстве не остаются', async () => {
  expect(await reopen(403)).toBeUndefined();
});
