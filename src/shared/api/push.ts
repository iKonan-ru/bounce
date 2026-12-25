// Push-уведомления на этом устройстве: подписка браузера и её запись на сервере
// (pocketbase/pb_hooks/push.pb.js). Подписка принадлежит человеку, а не браузеру: при выходе и
// входе другого человека она отменяется, и чужие уведомления на устройство не приходят.
import type PocketBase from 'pocketbase';
import { PUSH_DECLINED_KEY, PUSH_OWNER_KEY } from '../constants/push';
import { PushState } from '../types/push';
import { checkHasStringField } from '../utils/guards';
import { readChoice, writeChoice } from '../utils/stored-choice';
import { pb } from './pb';

/** Браузер умеет получать уведомления */
function checkIsSupported(): boolean {
  return ['serviceWorker', 'PushManager', 'Notification'].every(
    (name) => name in window || name in navigator
  );
}

/** Safari на iPhone и iPad вне экрана "Домой": только там есть navigator.standalone */
function checkIsIosBrowser(): boolean {
  return 'standalone' in navigator && navigator.standalone === false;
}

/** Запомненный на устройстве id пользователя */
function readUserId(key: string): string {
  return readChoice(key, (raw) => raw ?? '', '');
}

/** Подписка этого браузера */
async function getSubscription(): Promise<PushSubscription | null> {
  if (!checkIsSupported()) {
    return null;
  }

  const registration = await navigator.serviceWorker.getRegistration();

  return registration?.pushManager.getSubscription() ?? null;
}

/** Открытый ключ сервера */
async function fetchServerKey(): Promise<string> {
  const response: unknown = await pb.send('/api/bounce/push/key', {});

  if (checkHasStringField(response, 'key')) {
    return response.key;
  }

  throw new Error('неожиданный ответ сервера');
}

/** Подписка сделана с этим ключом сервера; у восстановленного из копии сервера он другой */
function checkHasKey(subscription: PushSubscription, key: string): boolean {
  const bytes = new Uint8Array(
    subscription.options.applicationServerKey ?? new ArrayBuffer()
  );
  const encoded = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

  return encoded === key;
}

/** Подписать браузер и записать подписку на сервере */
async function subscribe(userId: string): Promise<void> {
  if (!(await navigator.serviceWorker.getRegistration())) {
    throw new Error('нет service worker');
  }

  const { pushManager } = await navigator.serviceWorker.ready;
  const key = await fetchServerKey();
  let subscription = await pushManager.getSubscription();

  if (subscription && !checkHasKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }

  subscription ??= await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  await pb.send('/api/bounce/push/device', {
    method: 'POST',
    body: subscription.toJSON(),
  });
  writeChoice(PUSH_OWNER_KEY, userId);
}

/** Включены ли уведомления этого человека на этом устройстве, а если нет - почему */
export async function getPushState(userId: string): Promise<PushState> {
  if (!checkIsSupported()) {
    return checkIsIosBrowser() ? PushState.NeedsInstall : PushState.Unsupported;
  }

  if (Notification.permission === 'denied') {
    return PushState.Denied;
  }

  const isOwner = readUserId(PUSH_OWNER_KEY) === userId;
  const subscription = await getSubscription();

  return isOwner && subscription ? PushState.On : PushState.Off;
}

/**
 * Включить уведомления: системный запрос, затем подписка
 *
 * Вызывать прямо в обработчике нажатия: иначе Safari запрос не покажет
 */
export async function enablePush(userId: string): Promise<PushState> {
  const permission = await Notification.requestPermission();

  if (permission === 'denied') {
    return PushState.Denied;
  }

  if (permission === 'default') {
    return PushState.Off;
  }

  await subscribe(userId);

  return PushState.On;
}

/** Отключить устройство: сервер забудет его, когда служба ответит, что подписки больше нет */
export async function disconnectPush(): Promise<void> {
  writeChoice(PUSH_OWNER_KEY, '');
  const subscription = await getSubscription();
  await subscription?.unsubscribe();
}

/** Выключить в профиле: больше и не предлагать */
export async function disablePush(userId: string): Promise<PushState> {
  declinePushOffer(userId);
  await disconnectPush();

  return PushState.Off;
}

/** Обновить подписку вошедшего; оставшуюся от другого человека - отменить */
export async function syncPush(userId: string): Promise<void> {
  if (!checkIsSupported()) {
    return;
  }

  if (readUserId(PUSH_OWNER_KEY) !== userId) {
    await disconnectPush();

    return;
  }

  if (Notification.permission === 'granted') {
    await subscribe(userId);
  }
}

/** Предложить включить: человек ещё не отвечал ни нам, ни системному запросу */
export function checkCanOfferPush(userId: string): boolean {
  return (
    checkIsSupported() &&
    Notification.permission === 'default' &&
    readUserId(PUSH_DECLINED_KEY) !== userId
  );
}

/** Подсказать, что уведомлениям на iPhone нужен экран "Домой": человек ещё не ответил */
export function checkCanOfferInstall(userId: string): boolean {
  return (
    !checkIsSupported() &&
    checkIsIosBrowser() &&
    readUserId(PUSH_DECLINED_KEY) !== userId
  );
}

/** Больше не предлагать на этом устройстве */
export function declinePushOffer(userId: string): void {
  writeChoice(PUSH_DECLINED_KEY, userId);
}

/** Отправить упоминания из новой заметки сразу; не вышло - их отправит расписание сервера */
export function sendMentionPushes(client: PocketBase): void {
  client.send('/api/bounce/push/send', { method: 'POST' }).catch(console.error);
}
