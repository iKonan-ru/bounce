/// <reference path="../pb_data/types.d.ts" />

// Ограничения запросов, которые не видны прокси. Размер запроса и число одновременных загрузок
// ограничивает Caddy (deploy/bounce.caddy), частоту - настройки PocketBase
// (pb_migrations/1793706000_request_limits.js).
//
//   GET /api/bounce/upload-check   Caddy спрашивает перед приёмом файла: можно ли этому человеку
//   GET /api/bounce/text-check     то же перед приёмом большого текста: вошёл ли человек
//
// Общего обработчика на все запросы (routerUse) здесь нет намеренно: он держал бы отдельный движок
// JavaScript всё время запроса, а подключение за изменениями и прослушивание аудио длятся минутами.

routerAdd(
  'GET',
  '/api/bounce/upload-check',
  (event) => {
    if (!require(`${__hooks}/lib/access.js`).checkIsConfirmed(event.auth)) {
      throw new ForbiddenError('Нет доступа.');
    }

    // Caddy передаёт адрес, на который отправляют файл
    const target = event.request.header.get('X-Forwarded-Uri');

    const storage = require(`${__hooks}/lib/storage.js`);
    const bytes = Number(event.request.header.get('X-Upload-Length')) || 0;

    // копия восстанавливает сервер целиком: проектов и места у администратора может ещё не быть
    if (target.startsWith('/api/bounce/backup/')) {
      require(`${__hooks}/lib/backup.js`).requireAdmin(
        event.app,
        event.auth.id
      );
      storage.validateBackupSpace(event.app, bytes);

      return event.noContent(204);
    }

    const isAvatar = target.startsWith('/api/collections/users/');
    const { checkCanUploadAnywhere } = require(`${__hooks}/lib/roles.js`);

    if (!isAvatar && !checkCanUploadAnywhere(event.app, event.auth.id)) {
      throw new BadRequestError('С вашим доступом файлы не загружаются.');
    }

    // не помещается - отказ сразу, а не после долгой загрузки
    storage.validateFreeSpace(event.app, bytes);
    storage.validateLimit(event.app, event.auth, bytes);

    // кто загружал: по журналу видно, чья загрузка перегрузила сервер
    event.app.logger().warn('Загрузка файла', 'user', event.auth.id);

    return event.noContent(204);
  },
  $apis.requireAuth('users')
);

routerAdd(
  'GET',
  '/api/bounce/text-check',
  (event) => event.noContent(204),
  $apis.requireAuth('users')
);

// Приложение подписано на полтора десятка коллекций без параметров. Каждая подписка проверяется при
// каждом чужом сохранении, а параметры (expand, filter) делают проверку тяжёлой
onRealtimeSubscribeRequest((event) => {
  const SUBSCRIPTIONS_MAX = 40;
  const subscriptions = Array.from(event.subscriptions);

  if (
    subscriptions.length > SUBSCRIPTIONS_MAX ||
    subscriptions.some((name) => name.includes('?'))
  ) {
    throw new BadRequestError('Слишком много подписок.');
  }

  return event.next();
});

// Параметры запросов внутри пакета прокси не видит; приложение их там не передаёт
onBatchRequest((event) => {
  if (event.batch.some((request) => request.url.includes('?'))) {
    throw new BadRequestError(
      'Параметры в пакетном запросе не поддерживаются.'
    );
  }

  return event.next();
});
