// Push-уведомления: показ и нажатие. Подключается к service worker приложения (vite.config.ts,
// workbox.importScripts); текст готовит сервер (pocketbase/pb_hooks/lib/push.js).

self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/push-badge.png',
      data: { url },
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
