// Подключения ИИ: ключи и проверка доступа для сервера MCP (pb_hooks/ai.pb.js).

/** Коллекция подключений */
const COLLECTION = 'ai_connections';

/** Начало ключа: по нему видно, от чего он */
const KEY_PREFIX = 'bounce_';

/** Случайных знаков в ключе */
const KEY_LENGTH = 40;

/** Предел длины названия */
const NAME_MAX_LENGTH = 60;

/** Подключений у одного человека */
const CONNECTIONS_MAX = 20;

/** Сколько живёт токен, с которым сервер MCP читает данные: один вызов, секунды */
const SESSION_SECONDS = 120;

/** Как часто отмечать, что подключением пользовались, мс */
const USED_STEP_MS = 10 * 60 * 1000;

/** Вид токена OAuth, с которым приходят за данными */
const ACCESS_TOKEN = 'access';

/** Подключения человека */
function findConnections(app, userId) {
  return app.findRecordsByFilter(COLLECTION, 'user = {:user}', '', 0, 0, {
    user: userId,
  });
}

/** Закрыть все подключения человека */
function forgetConnections(app, userId) {
  for (const connection of findConnections(app, userId)) {
    app.delete(connection);
  }
}

/** Подключать ИИ могут администратор и создатели проектов, с подключённой 2FA */
function checkCanConnect(user) {
  const access = require(`${__hooks}/lib/access.js`);

  return access.checkIsTotpRequired(user) && access.checkIsConfirmed(user);
}

/** Новое подключение; без права, без 2FA и сверх предела - отказ */
function createConnection(app, user, fields) {
  if (!checkCanConnect(user)) {
    throw new ForbiddenError(
      'Подключать ИИ могут администратор и создатели проектов, с подключённой 2FA.'
    );
  }

  if (findConnections(app, user.id).length >= CONNECTIONS_MAX) {
    throw new BadRequestError('Слишком много подключений: отключите лишние.');
  }

  const connection = new Record(app.findCollectionByNameOrId(COLLECTION));
  connection.set('user', user.id);
  for (const [name, value] of Object.entries(fields)) {
    connection.set(name, value);
  }
  app.save(connection);
}

/** Ключ для приложения, которое принимает его в настройках; в базе остаётся только хеш */
function createKey(event) {
  const { name } = event.requestInfo().body;
  const title = typeof name === 'string' ? name.trim() : '';

  if (!title || title.length > NAME_MAX_LENGTH) {
    throw new BadRequestError('Укажите название.');
  }

  const key = `${KEY_PREFIX}${$security.randomString(KEY_LENGTH)}`;
  createConnection(event.app, event.auth, {
    name: title,
    kind: 'key',
    key_hash: $security.sha256(key),
  });

  return { key };
}

/** Содержимое подписанного токена; чужой, подделанный или просроченный - null */
function readToken(app, token, use) {
  try {
    const { id } = $security.parseUnverifiedJWT(token);
    const connection = app.findRecordById(COLLECTION, String(id));
    const claims = $security.parseJWT(token, connection.getString('secret'));

    return claims.use === use ? { connection, claims } : null;
  } catch (_error) {
    return null;
  }
}

/** Подключение по ключу или токену доступа; нет такого - null */
function findConnection(app, token) {
  if (!token.startsWith(KEY_PREFIX)) {
    const found = readToken(app, token, ACCESS_TOKEN);

    return found && found.connection;
  }

  try {
    return app.findFirstRecordByData(
      COLLECTION,
      'key_hash',
      $security.sha256(token)
    );
  } catch (_error) {
    return null;
  }
}

/** Отметить, что подключением пользуются */
function markUsed(app, connection) {
  const usedAt = Date.parse(connection.getString('last_used_at')) || 0;

  if (Date.now() - usedAt > USED_STEP_MS) {
    connection.set('last_used_at', new Date().toISOString());
    app.save(connection);
  }
}

/**
 * Чьё это подключение: короткий токен человека, с которым сервер MCP читает данные по его правам
 *
 * Токен даёт больше, чем разрешено ИИ, поэтому отвечает только серверу MCP: он приходит напрямую по
 * сети Docker, а запрос из интернета Caddy всегда помечает X-Forwarded-For
 */
function openSession(event) {
  if (event.requestInfo().headers.x_forwarded_for) {
    throw new NotFoundError();
  }

  const { token } = event.requestInfo().body;
  const connection = findConnection(event.app, String(token || ''));

  if (!connection) {
    throw new UnauthorizedError('Подключение не найдено.');
  }

  const user = event.app.findRecordById('users', connection.getString('user'));

  if (!checkCanConnect(user)) {
    throw new UnauthorizedError('Доступ закрыт.');
  }

  markUsed(event.app, connection);

  return {
    connection: connection.id,
    token: user.newStaticAuthToken(SESSION_SECONDS * 1e9),
    user: user.id,
  };
}

module.exports = {
  ACCESS_TOKEN,
  COLLECTION,
  checkCanConnect,
  createConnection,
  createKey,
  forgetConnections,
  openSession,
  readToken,
};
