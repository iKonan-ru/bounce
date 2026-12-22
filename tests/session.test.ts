// Продление сессии открытого приложения (features/auth/api/auth.ts): запрос подменён, расписание настоящее.
import { ClientResponseError } from 'pocketbase';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Collections, pb } from '@/shared/api';
import { DAY_MS, MINUTE_MS } from '@/shared/constants';

/** Час, мс */
const HOUR_MS = 60 * MINUTE_MS;

/** Подменённое продление сессии */
const authRefresh = vi.spyOn(pb.collection(Collections.Users), 'authRefresh');

/** Подменённый документ: по нему приложение узнаёт о возвращении */
const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });

/** Вернуться в приложение */
function returnToApp(): void {
  page.dispatchEvent(new Event('visibilitychange'));
}

/** Запустить продление; модуль грузится после подмены документа */
async function start(): Promise<void> {
  const { startSessionRefresh } = await import('@/features/auth');
  await startSessionRefresh();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('document', page);
  vi.spyOn(pb.authStore, 'isValid', 'get').mockReturnValue(true);
  authRefresh.mockReset();
  authRefresh.mockResolvedValue({
    token: '',
    record: { id: 'u1', collectionId: 'x', collectionName: 'users' },
  });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('сессия продлевается при запуске, раз в сутки и при возвращении, сбой сети повторяется', async () => {
  await start();
  expect(authRefresh).toHaveBeenCalledTimes(1);

  // недавно продлена: возвращение ничего не запрашивает
  returnToApp();
  await vi.advanceTimersByTimeAsync(DAY_MS - HOUR_MS);
  expect(authRefresh).toHaveBeenCalledTimes(1);

  // прошли сутки: продлевает таймер
  await vi.advanceTimersByTimeAsync(HOUR_MS);
  expect(authRefresh).toHaveBeenCalledTimes(2);

  // таймеры в фоне стояли: продлевает возвращение; без сети - повтор при следующем
  vi.setSystemTime(Date.now() + DAY_MS);
  authRefresh.mockRejectedValueOnce(new ClientResponseError({ status: 0 }));
  returnToApp();
  await vi.advanceTimersByTimeAsync(0);
  expect(authRefresh).toHaveBeenCalledTimes(3);
  returnToApp();
  await vi.advanceTimersByTimeAsync(0);
  expect(authRefresh).toHaveBeenCalledTimes(4);
  returnToApp();
  expect(authRefresh).toHaveBeenCalledTimes(4);
});
