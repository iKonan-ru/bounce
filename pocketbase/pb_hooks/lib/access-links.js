// Одноразовые ссылки (pb_hooks/access-links.pb.js): приглашение в проект и новый пароль.

/** Коллекция ссылок */
const COLLECTION = 'access_links';

/** Знаков в ключе ссылки */
const TOKEN_LENGTH = 40;

/** Сколько действует ссылка: 7 дней, мс */
const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** Роли, которые можно дать приглашением */
const ROLES = ['editor', 'contributor', 'commenter', 'viewer'];

/** Логин: как в приложении (pages/admin-users) */
const USERNAME_RE = /^[a-z0-9][a-z0-9_.-]{2,31}$/;

/** Наименьшая длина пароля */
const PASSWORD_MIN_LENGTH = 8;

/** Предел длины имени */
const NAME_MAX_LENGTH = 60;

/** Отказ с кодом причины: приложение узнаёт её по полю code */
function createRefusal(code, message) {
  return new BadRequestError(message, {
    code: new ValidationError(code, message),
  });
}

/** Выполнить одной транзакцией и вернуть результат: сам runInTransaction его не возвращает */
function runAtomically(event, action) {
  let result = null;
  event.app.runInTransaction((app) => {
    result = action(app);
  });

  return result;
}

/** Строка из тела запроса; нет или не строка - пусто */
function getBodyString(event, field) {
  const value = event.requestInfo().body[field];

  return typeof value === 'string' ? value : '';
}

/** Сохранить новую ссылку; ключ виден только в ответе на этот запрос */
function createLink(app, fields) {
  // просроченные ссылки больше не нужны никому
  const expired = app.findRecordsByFilter(
    COLLECTION,
    'expires_at <= @now',
    '',
    0,
    0
  );
  for (const link of expired) {
    app.delete(link);
  }

  const token = $security.randomString(TOKEN_LENGTH);
  const link = new Record(app.findCollectionByNameOrId(COLLECTION));
  for (const [name, value] of Object.entries(fields)) {
    link.set(name, value);
  }
  link.set('token_hash', $security.sha256(token));
  link.set('expires_at', new Date(Date.now() + LIFETIME_MS).toISOString());
  app.save(link);

  return { id: link.id, token, expires_at: link.getString('expires_at') };
}

/**
 * Кто может выдать человеку ссылку для нового пароля: администратор, а своим приглашённым - ещё и
 * тот, кому администратор разрешил создавать проекты
 *
 * Пароли администраторов и создателей проектов пригласившему не доверяются
 */
function checkCanIssuePassword(actor, user) {
  if (actor.getBool('disabled') || !actor.getBool('totp_enabled')) {
    return false;
  }

  const isPrivileged =
    user.getBool('is_admin') || user.getBool('can_create_projects');
  const isInviter =
    user.getString('invited_by') === actor.id &&
    actor.getBool('can_create_projects');

  return (
    actor.getBool('is_admin') ||
    (isInviter && !isPrivileged && !user.getBool('disabled'))
  );
}

/** Действующая ссылка по ключу; погашена, отозвана, просрочена или автор потерял право - отказ */
function findLink(app, token, kind) {
  const refusal = createRefusal(
    'link_invalid',
    'Ссылка больше не действует. Попросите прислать новую.'
  );
  let link = null;
  try {
    link = app.findFirstRecordByFilter(
      COLLECTION,
      'token_hash = {:hash} && expires_at > @now',
      { hash: $security.sha256(token) }
    );
  } catch (_error) {
    throw refusal;
  }

  const isWrongKind = Boolean(kind) && link.getString('kind') !== kind;
  const author = app.findRecordById('users', link.getString('author'));

  if (isWrongKind || author.getBool('disabled')) {
    throw refusal;
  }

  // права могли поменяться после выдачи ссылки
  const isPassword = link.getString('kind') === 'password';
  const user =
    isPassword && app.findRecordById('users', link.getString('user'));

  if (user && !checkCanIssuePassword(author, user)) {
    throw refusal;
  }

  return link;
}

/** Владелец приглашает в свой проект */
function createInvite(event) {
  const project = event.app.findRecordById(
    'projects',
    event.request.pathValue('id')
  );
  const isOwner = project.getString('owner') === event.auth.id;
  const access = require(`${__hooks}/lib/access.js`);

  if (!isOwner || !access.checkIsConfirmed(event.auth)) {
    throw new ForbiddenError('Приглашать может владелец проекта.');
  }

  const name = getBodyString(event, 'name').trim();
  const role = getBodyString(event, 'role');

  if (!name || name.length > NAME_MAX_LENGTH || !ROLES.includes(role)) {
    throw new BadRequestError('Укажите имя и доступ.');
  }

  return createLink(event.app, {
    kind: 'invite',
    author: event.auth.id,
    project: project.id,
    name,
    role,
    can_upload: event.requestInfo().body.can_upload === true,
  });
}

/** Ссылка для нового пароля; прежние ссылки этого человека гаснут */
function createPasswordLink(event) {
  const user = event.app.findRecordById('users', event.request.pathValue('id'));

  if (!checkCanIssuePassword(event.auth, user)) {
    throw new ForbiddenError(
      'Ссылку для пароля выдаёт администратор или тот, кто пригласил человека.'
    );
  }

  return runAtomically(event, (app) => {
    deletePasswordLinks(app, user.id);

    return createLink(app, {
      kind: 'password',
      author: event.auth.id,
      user: user.id,
    });
  });
}

/** Погасить все ссылки для пароля этого человека */
function deletePasswordLinks(app, userId) {
  const links = app.findRecordsByFilter(
    COLLECTION,
    'kind = "password" && user = {:user}',
    '',
    0,
    0,
    { user: userId }
  );
  for (const link of links) {
    app.delete(link);
  }
}

/** Что покажет страница ссылки до входа */
function describeLink(event) {
  const { app } = event;
  const link = findLink(app, getBodyString(event, 'token'));
  const kind = link.getString('kind');

  if (kind === 'password') {
    const user = app.findRecordById('users', link.getString('user'));

    return { kind, username: user.getString('username') };
  }

  const project = app.findRecordById('projects', link.getString('project'));
  const author = app.findRecordById('users', link.getString('author'));

  return {
    kind,
    name: link.getString('name'),
    role: link.getString('role'),
    project: project.getString('name'),
    author: author.getString('name'),
  };
}

/** Пароль из запроса; короткий - отказ */
function getNewPassword(event) {
  const password = getBodyString(event, 'password');

  if (password.length < PASSWORD_MIN_LENGTH) {
    throw createRefusal('password_short', 'Пароль - не короче 8 символов.');
  }

  return password;
}

/** Логин занят */
function checkIsUsernameTaken(app, username) {
  try {
    app.findFirstRecordByData('users', 'username', username);

    return true;
  } catch (_error) {
    return false;
  }
}

/** Добавить человека в проект приглашения и погасить ссылку */
function acceptInvite(app, link, userId) {
  const project = app.findRecordById('projects', link.getString('project'));
  const isAdded = require(`${__hooks}/lib/roles.js`).addMember(
    project,
    userId,
    link.getString('role'),
    link.getBool('can_upload')
  );

  // участник, открывший чужую ссылку, её не гасит: она для другого человека
  if (isAdded) {
    app.save(project);
    app.delete(link);
  }

  return { project: project.id };
}

/** Новая учётная запись по приглашению - без прав администратора и создания проектов */
function register(event) {
  const username = getBodyString(event, 'username').trim().toLowerCase();
  const name = getBodyString(event, 'name').trim();
  const password = getNewPassword(event);
  const token = getBodyString(event, 'token');

  if (!USERNAME_RE.test(username)) {
    throw createRefusal(
      'username_invalid',
      'Логин - от 3 знаков: латиница, цифры, точка, дефис.'
    );
  }

  if (!name || name.length > NAME_MAX_LENGTH) {
    throw new BadRequestError('Укажите имя.');
  }

  return runAtomically(event, (app) => {
    const link = findLink(app, token, 'invite');

    if (checkIsUsernameTaken(app, username)) {
      throw createRefusal('username_taken', 'Такой логин уже занят.');
    }

    const user = new Record(app.findCollectionByNameOrId('users'));
    user.set('username', username);
    user.set('name', name);
    user.setPassword(password);
    user.set('invited_by', link.getString('author'));
    app.save(user);

    return acceptInvite(app, link, user.id);
  });
}

/** Приглашение принимает тот, у кого учётная запись уже есть */
function join(event) {
  const token = getBodyString(event, 'token');

  if (!require(`${__hooks}/lib/access.js`).checkIsConfirmed(event.auth)) {
    throw new ForbiddenError('Сначала подключите 2FA.');
  }

  return runAtomically(event, (app) =>
    acceptInvite(app, findLink(app, token, 'invite'), event.auth.id)
  );
}

/** Новый пароль по ссылке: открытые сессии закрываются, 2FA остаётся */
function setPassword(event) {
  const password = getNewPassword(event);
  const token = getBodyString(event, 'token');

  return runAtomically(event, (app) => {
    const link = findLink(app, token, 'password');
    const user = app.findRecordById('users', link.getString('user'));
    user.setPassword(password);
    user.refreshTokenKey();
    app.save(user);
    deletePasswordLinks(app, user.id);

    return { username: user.getString('username') };
  });
}

module.exports = {
  createInvite,
  createPasswordLink,
  describeLink,
  register,
  join,
  setPassword,
};
