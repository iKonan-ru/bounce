import { checkHasStringField } from '@/shared/utils';
import type { AnyRouter } from '@tanstack/react-router';

/** Нажали на уведомление, а приложение открыто: перейти без перезагрузки (public/push-sw.js) */
export function watchNotificationClicks(router: AnyRouter): void {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  navigator.serviceWorker.addEventListener('message', (event) => {
    const { data }: MessageEvent<unknown> = event;
    const isOpen =
      checkHasStringField(data, 'type') && data.type === 'bounce-open';

    if (isOpen && checkHasStringField(data, 'url')) {
      router.history.push(data.url);
    }
  });
}
