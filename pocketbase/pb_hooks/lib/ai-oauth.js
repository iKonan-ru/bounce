// Вход приложения ИИ через Bounce: OAuth 2.1 с PKCE, как требует протокол MCP (pb_hooks/ai.pb.js).
//
// Приложения не хранятся: адрес возврата может быть только из списка ниже, поэтому чужой сайт не
// получит доступ, даже если назовётся ChatGPT. Новому приложению нужен его адрес в этом списке.

/** Страница, на которой человек разрешает доступ */
const CONNECT_PATH = '/connect';

/** Разрешённый доступ: только чтение */
const SCOPE = 'read';

/** Адреса возврата и название, которое увидит человек */
const CLIENTS = [
  {
    name: 'ChatGPT',
    redirect:
      /^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/,
  },
  {
    name: 'Claude',
    redirect: /^https:\/\/claude\.(ai|com)\/api\/mcp\/auth_callback$/,
  },
  {
    // Claude Code, Codex и другие программы ждут ответа на своём же компьютере
    name: 'Программа на этом компьютере',
    redirect:
      /^http:\/\/(localhost|127\.0\.0\.1)(:[0-9]{1,5})?(\/[A-Za-z0-9/_.-]*)?$/,
  },
];

/** Проверочный код PKCE: SHA-256 в base64url */
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;

/** Сколько действует одноразовый код, мс */
const CODE_LIFETIME_MS = 5 * 60 * 1000;

/** Сколько действует токен доступа, секунды */
const ACCESS_SECONDS = 60 * 60;

/** Сколько подключение живёт без обращений, секунды: 60 дней */
const REFRESH_SECONDS = 60 * 24 * 60 * 60;

/** Сколько ещё принимается прежний токен продления: ответ мог не дойти или запросов было два, мс */
const ROTATION_GRACE_MS = 60 * 1000;

/** Вид токена продления */
const REFRESH_TOKEN = 'refresh';

/** Сколько страница разрешения ждёт человека, секунды: он может сначала войти и подключить 2FA */
const REQUEST_SECONDS = 60 * 60;

/** Предел длины значений, которые приложение ИИ получает обратно */
const VALUE_MAX_LENGTH = 1000;

/** Адрес Bounce без косой черты в конце */
function getIssuer() {
  return $os.getenv('BOUNCE_URL').replace(/\/$/, '');
}

/** Адрес сервера MCP */
function getResource() {
  return `${getIssuer()}/mcp`;
}

/** Кто выдаёт доступ к серверу MCP (RFC 9728) */
function getResourceMetadata() {
  return {
    resource: getResource(),
    resource_name: 'Bounce',
    authorization_servers: [getIssuer()],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ['header'],
  };
}

/** Адреса и возможности входа (RFC 8414) */
function getServerMetadata() {
  const issuer = getIssuer();

  return {
    issuer,
    authorization_endpoint: `${issuer}/api/bounce/ai/oauth/authorize`,
    token_endpoint: `${issuer}/api/bounce/ai/oauth/token`,
    registration_endpoint: `${issuer}/api/bounce/ai/oauth/register`,
    scopes_supported: [SCOPE],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: ['none'],
    code_challenge_methods_supported: ['S256'],
    authorization_response_iss_parameter_supported: true,
  };
}

/** Строка из тела запроса; нет, не строка или слишком длинная - пусто */
function getValue(body, field) {
  const value = body[field];

  return typeof value === 'string' && value.length <= VALUE_MAX_LENGTH
    ? value
    : '';
}

/** Приложение ИИ по адресу возврата */
function findClient(redirectUri) {
  return CLIENTS.find((client) => client.redirect.test(redirectUri));
}

/** Отказ в виде, который понимает приложение ИИ */
function refuse(event, error) {
  event.response.header().set('Cache-Control', 'no-store');

  return event.json(400, { error });
}

/** Знакомство: приложение получает имя, хранить его незачем */
function register(event) {
  const redirects = event.requestInfo().body.redirect_uris;
  const uris = Array.isArray(redirects) ? redirects.map(String) : [];

  if (uris.length === 0 || !uris.every(findClient)) {
    return refuse(event, 'invalid_redirect_uri');
  }

  return event.json(201, {
    client_id: $security.randomString(24),
    client_name: findClient(uris[0]).name,
    redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    scope: SCOPE,
  });
}

/** Адрес возврата с ответом */
function getReturnUrl(request, params) {
  const pairs = { ...params, state: request.state, iss: getIssuer() };
  const query = Object.entries(pairs)
    .filter(([, value]) => value !== '')
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');

  return `${request.redirect_uri}?${query}`;
}

/** Параметры входа; чужой адрес возврата или нет PKCE - null */
function parseRequest(params) {
  const request = {
    client_id: getValue(params, 'client_id'),
    redirect_uri: getValue(params, 'redirect_uri'),
    response_type: getValue(params, 'response_type'),
    code_challenge: getValue(params, 'code_challenge'),
    code_challenge_method: getValue(params, 'code_challenge_method'),
    state: getValue(params, 'state'),
    resource: getValue(params, 'resource'),
  };
  const isValid = [
    findClient(request.redirect_uri),
    request.client_id,
    request.response_type === 'code',
    request.code_challenge_method === 'S256',
    CHALLENGE_RE.test(request.code_challenge),
    !params.resource || request.resource === getResource(),
    !params.state || request.state,
  ].every(Boolean);

  return isValid ? request : null;
}

/**
 * Начало входа: параметры переходят на страницу разрешения после "#"
 *
 * Так их не меняет маршрутизатор приложения и не видно в журналах. JWT здесь только упаковка с
 * сроком: подпись ничего не доказывает, поэтому параметры проверяются снова при разрешении
 */
function startRequest(event) {
  const request = parseRequest(event.requestInfo().query);
  const packed = request
    ? $security.createJWT(request, CONNECT_PATH, REQUEST_SECONDS)
    : '';

  return event.redirect(302, `${getIssuer()}${CONNECT_PATH}#${packed}`);
}

/** Параметры, с которыми открылась страница разрешения */
function readRequest(event) {
  const { body } = event.requestInfo();
  let request = null;
  try {
    request = parseRequest($security.parseUnverifiedJWT(String(body.request)));
  } catch (_error) {
    // просрочены или повреждены
  }

  if (!request) {
    throw new BadRequestError(
      'Это приложение не подключается к Bounce. Начните подключение в нём заново.'
    );
  }

  return request;
}

/** Что покажет страница разрешения */
function describeRequest(event) {
  const request = readRequest(event);

  return {
    name: findClient(request.redirect_uri).name,
    deny_url: getReturnUrl(request, { error: 'access_denied' }),
  };
}

/** Удалить начатые и брошенные подключения: код давно не действует */
function deleteAbandoned(app) {
  const abandoned = app.findRecordsByFilter(
    'ai_connections',
    'code_hash != "" && expires_at <= @now',
    '',
    0,
    0
  );
  for (const connection of abandoned) {
    app.delete(connection);
  }
}

/** Человек разрешил доступ: одноразовый код для приложения ИИ */
function approve(event) {
  const request = readRequest(event);
  const code = $security.randomString(40);
  deleteAbandoned(event.app);
  require(`${__hooks}/lib/ai.js`).createConnection(event.app, event.auth, {
    name: findClient(request.redirect_uri).name,
    kind: 'oauth',
    code_hash: $security.sha256(code),
    code_request: request,
    expires_at: new Date(Date.now() + CODE_LIFETIME_MS).toISOString(),
  });

  return { url: getReturnUrl(request, { code }) };
}

/** Действует ли ещё подключение */
function checkIsAlive(connection) {
  return Date.parse(connection.getString('expires_at')) > Date.now();
}

/** Токены подключения: доступ на час и продление */
function createTokens(connection) {
  const { ACCESS_TOKEN } = require(`${__hooks}/lib/ai.js`);
  const { id } = connection;
  const secret = connection.getString('secret');

  return {
    access_token: $security.createJWT(
      { id, use: ACCESS_TOKEN },
      secret,
      ACCESS_SECONDS
    ),
    token_type: 'Bearer',
    expires_in: ACCESS_SECONDS,
    refresh_token: $security.createJWT(
      { id, use: REFRESH_TOKEN, generation: connection.getInt('generation') },
      secret,
      REFRESH_SECONDS
    ),
    scope: SCOPE,
  };
}

/** Продлить жизнь подключения и сменить номер токена продления */
function rotate(app, connection) {
  connection.set('generation', connection.getInt('generation') + 1);
  connection.set('rotated_at', new Date().toISOString());
  connection.set(
    'expires_at',
    new Date(Date.now() + REFRESH_SECONDS * 1000).toISOString()
  );
  app.save(connection);
}

/** Проверочный код PKCE по секрету, который приложение назвало при обмене */
function getChallenge(verifier) {
  const hex = $security.sha256(verifier);
  const bytes = hex.match(/../g).map((pair) => parseInt(pair, 16));

  return require(`${__hooks}/lib/web-push.js`).encode(bytes);
}

/** Обмен одноразового кода; второй раз код не найдётся */
function exchangeCode(app, body) {
  let connection = null;
  try {
    connection = app.findFirstRecordByFilter(
      'ai_connections',
      'code_hash = {:hash}',
      { hash: $security.sha256(getValue(body, 'code')) }
    );
  } catch (_error) {
    return null;
  }

  const request = JSON.parse(connection.getString('code_request'));
  const isValid =
    checkIsAlive(connection) &&
    request.client_id === getValue(body, 'client_id') &&
    request.redirect_uri === getValue(body, 'redirect_uri') &&
    // PKCE: код меняет только тот, кто начал вход
    request.code_challenge === getChallenge(getValue(body, 'code_verifier'));

  if (!isValid) {
    app.delete(connection);

    return null;
  }

  connection.set('code_hash', '');
  connection.set('code_request', null);
  connection.set('secret', $security.randomString(50));
  rotate(app, connection);

  return createTokens(connection);
}

/**
 * Продление: каждый раз новый токен
 *
 * Прежний принимается ещё минуту и даёт те же права, что новый. Старше - значит, его украли или
 * скопировали: подключение закрывается
 */
function refresh(app, body) {
  const { readToken } = require(`${__hooks}/lib/ai.js`);
  const found = readToken(app, getValue(body, 'refresh_token'), REFRESH_TOKEN);

  if (!found || !checkIsAlive(found.connection)) {
    return null;
  }

  const { connection, claims } = found;
  const generation = connection.getInt('generation');

  if (claims.generation === generation) {
    rotate(app, connection);

    return createTokens(connection);
  }

  const rotatedAt = Date.parse(connection.getString('rotated_at'));
  const isJustRotated =
    claims.generation === generation - 1 &&
    Date.now() - rotatedAt < ROTATION_GRACE_MS;

  if (isJustRotated) {
    return createTokens(connection);
  }

  app.delete(connection);

  return null;
}

/** Токены в обмен на код или на токен продления */
function issueTokens(event) {
  const { body } = event.requestInfo();
  const grants = { authorization_code: exchangeCode, refresh_token: refresh };
  const grant = grants[getValue(body, 'grant_type')];

  if (!grant) {
    return refuse(event, 'unsupported_grant_type');
  }

  let tokens = null;
  event.app.runInTransaction((app) => {
    tokens = grant(app, body);
  });

  if (!tokens) {
    return refuse(event, 'invalid_grant');
  }

  event.response.header().set('Cache-Control', 'no-store');

  return event.json(200, tokens);
}

module.exports = {
  approve,
  describeRequest,
  getResourceMetadata,
  getServerMetadata,
  issueTokens,
  register,
  startRequest,
};
