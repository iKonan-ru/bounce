/// <reference path="../pb_data/types.d.ts" />

// Заблокированная учётная запись (pb_migrations/1763700000_disabled_users.js): при блокировке все
// её сессии закрываются (новый tokenKey - прежние токены, в том числе файловые, недействительны),
// а вход и продление сессии отклоняются. О блокировке сообщается только после верного пароля
// и кода, как и о 2FA.

// Кто завёл человека, тот сможет его удалить (pb_hooks/accounts.pb.js)
onRecordCreateRequest((event) => {
  if (event.auth && !event.hasSuperuserAuth()) {
    event.record.set('invited_by', event.auth.id);
  }

  return event.next();
}, 'users');

onRecordUpdateRequest((event) => {
  const isDisabledNow =
    event.record.getBool('disabled') &&
    !event.record.original().getBool('disabled');

  if (isDisabledNow) {
    event.record.refreshTokenKey();
  }

  return event.next();
}, 'users');

onRecordAuthRequest((event) => {
  const isDisabled = Boolean(event.record) && event.record.getBool('disabled');

  if (isDisabled) {
    throw new BadRequestError('Учётная запись заблокирована.', {
      code: new ValidationError(
        'user_disabled',
        'Учётная запись заблокирована.'
      ),
    });
  }

  return event.next();
}, 'users');

// Почему закрылась сессия: прежний токен после блокировки не проверить, поэтому приложение
// спрашивает по id. Случайный id знают сам человек и люди его проектов, а они и так видят, что он
// заблокирован или удалён.
//
//   GET /api/bounce/users/{id}/state -> { state: 'active' | 'blocked' | 'deleted' }
routerAdd('GET', '/api/bounce/users/{id}/state', (event) => {
  let state = 'active';

  try {
    const user = event.app.findRecordById(
      'users',
      event.request.pathValue('id')
    );

    if (user.getBool('deleted')) {
      state = 'deleted';
    } else if (user.getBool('disabled')) {
      state = 'blocked';
    }
  } catch {
    // без общих записей учётная запись удаляется целиком
    state = 'deleted';
  }

  return event.json(200, { state });
});
