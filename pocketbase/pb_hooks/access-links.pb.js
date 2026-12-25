/// <reference path="../pb_data/types.d.ts" />

// Одноразовые ссылки: приглашение в проект и новый пароль. Ссылка живёт 7 дней и гаснет после
// использования, а не открытия. Ключ приходит в теле запроса: в адресе он попал бы в журналы.
//
//   POST /api/bounce/projects/{id}/invites      владелец: { name, role, can_upload } -> ключ
//   POST /api/bounce/users/{id}/password-link   администратор или пригласивший -> ключ
//   POST /api/bounce/access-links/view          { token } -> что это за ссылка
//   POST /api/bounce/access-links/register      { token, username, name, password } -> { project }
//   POST /api/bounce/access-links/join          { token }, вход выполнен -> { project }
//   POST /api/bounce/access-links/password      { token, password } -> { username }

routerAdd(
  'POST',
  '/api/bounce/projects/{id}/invites',
  (event) =>
    event.json(
      200,
      require(`${__hooks}/lib/access-links.js`).createInvite(event)
    ),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/users/{id}/password-link',
  (event) =>
    event.json(
      200,
      require(`${__hooks}/lib/access-links.js`).createPasswordLink(event)
    ),
  $apis.requireAuth('users')
);

routerAdd('POST', '/api/bounce/access-links/view', (event) =>
  event.json(200, require(`${__hooks}/lib/access-links.js`).describeLink(event))
);

routerAdd('POST', '/api/bounce/access-links/register', (event) =>
  event.json(200, require(`${__hooks}/lib/access-links.js`).register(event))
);

routerAdd(
  'POST',
  '/api/bounce/access-links/join',
  (event) =>
    event.json(200, require(`${__hooks}/lib/access-links.js`).join(event)),
  $apis.requireAuth('users')
);

routerAdd('POST', '/api/bounce/access-links/password', (event) =>
  event.json(200, require(`${__hooks}/lib/access-links.js`).setPassword(event))
);
