// Push-уведомления: показ и нажатие. Подключается к service worker приложения (vite.config.ts,
// workbox.importScripts); текст готовит сервер (pocketbase/pb_hooks/lib/push.js).

/** "Вт, 29 дек., 19:00 - 21:00" по часам устройства */
function getLocalWhen({ start, end }) {
  const get = (options) =>
    new Intl.DateTimeFormat('ru', options).format(new Date(start));
  const weekday = get({ weekday: 'short' });
  const [startTime, endTime] = [start, end].map((moment) =>
    new Intl.DateTimeFormat('ru', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(moment))
  );
  const day = get({ day: 'numeric', month: 'short' });

  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day}, ${startTime} - ${endTime}`;
}

/**
 * Событие календаря: сервер пишет время по часам события, а телефон в другом поясе - по своим.
 * Напоминание, которое дождалось выключенного телефона, показывается без "через час"
 */
function getText({ title, body, local, lateAt, lateTitle }) {
  const isAway =
    local &&
    Intl.DateTimeFormat().resolvedOptions().timeZone !== local.timezone;

  return {
    title: lateAt && Date.now() > lateAt ? lateTitle : title,
    // функция, а не строка: в тексте события может быть "$&"
    body: isAway
      ? local.body.replace('{when}', () => getLocalWhen(local))
      : body,
  };
}

self.addEventListener('push', (event) => {
  const message = event.data.json();
  const { title, body } = getText(message);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/push-badge.png',
      data: { url: message.url },
    })
  );
});

/**
 * Открытое приложение само переходит на страницу (app/utils/notifications.ts): перезагрузка
 * остановила бы музыку. Закрытое - открывается сразу на ней
 */
async function openPage(url) {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });
  const [opened] = windows;

  if (!opened) {
    await self.clients.openWindow(url);

    return;
  }

  await opened.focus();
  opened.postMessage({ type: 'bounce-open', url });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openPage(event.notification.data.url));
});
