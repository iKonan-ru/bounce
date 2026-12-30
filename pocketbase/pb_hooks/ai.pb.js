/// <reference path="../pb_data/types.d.ts" />

// Подключение ИИ к своим данным: ChatGPT, Claude и другие ходят в сервер MCP (папка mcp), а он
// узнаёт здесь, чьё это подключение. Доступ только на чтение.
//
//   POST /api/bounce/ai/keys             { name } -> { key }    ключ виден только в этом ответе
//   POST /api/bounce/ai/session          { token } -> { token, user }    только для сервера MCP
//
// Вход через Bounce (OAuth 2.1 с PKCE): приложение ИИ открывает authorize, человек разрешает доступ
// на странице /connect, приложение меняет одноразовый код на токены.
//
//   GET  /.well-known/oauth-protected-resource[/mcp]   кто выдаёт доступ к серверу MCP
//   GET  /.well-known/oauth-authorization-server       адреса входа
//   POST /api/bounce/ai/oauth/register   приложение ИИ знакомится с сервером
//   GET  /api/bounce/ai/oauth/authorize  начало входа -> страница /connect
//   POST /api/bounce/ai/oauth/view       { request } -> { name, deny_url }
//   POST /api/bounce/ai/oauth/approve    { request }, вход выполнен -> { url }
//   POST /api/bounce/ai/oauth/token      код или токен продления -> токены

routerAdd(
  'POST',
  '/api/bounce/ai/keys',
  (event) => event.json(200, require(`${__hooks}/lib/ai.js`).createKey(event)),
  $apis.requireAuth('users')
);

routerAdd('POST', '/api/bounce/ai/session', (event) =>
  event.json(200, require(`${__hooks}/lib/ai.js`).openSession(event))
);

routerAdd('GET', '/.well-known/oauth-protected-resource', (event) =>
  event.json(200, require(`${__hooks}/lib/ai-oauth.js`).getResourceMetadata())
);

routerAdd('GET', '/.well-known/oauth-protected-resource/mcp', (event) =>
  event.json(200, require(`${__hooks}/lib/ai-oauth.js`).getResourceMetadata())
);

routerAdd('GET', '/.well-known/oauth-authorization-server', (event) =>
  event.json(200, require(`${__hooks}/lib/ai-oauth.js`).getServerMetadata())
);

routerAdd('POST', '/api/bounce/ai/oauth/register', (event) =>
  require(`${__hooks}/lib/ai-oauth.js`).register(event)
);

routerAdd('GET', '/api/bounce/ai/oauth/authorize', (event) =>
  require(`${__hooks}/lib/ai-oauth.js`).startRequest(event)
);

routerAdd('POST', '/api/bounce/ai/oauth/view', (event) =>
  event.json(200, require(`${__hooks}/lib/ai-oauth.js`).describeRequest(event))
);

routerAdd(
  'POST',
  '/api/bounce/ai/oauth/approve',
  (event) =>
    event.json(200, require(`${__hooks}/lib/ai-oauth.js`).approve(event)),
  $apis.requireAuth('users')
);

routerAdd('POST', '/api/bounce/ai/oauth/token', (event) =>
  require(`${__hooks}/lib/ai-oauth.js`).issueTokens(event)
);

// Сменился пароль, сбросили 2FA, человека заблокировали или удалили, забрали право создавать проекты:
// подключения ИИ закрываются
onRecordUpdate((event) => {
  const before = event.record.original().tokenKey();
  event.next();

  const ai = require(`${__hooks}/lib/ai.js`);

  if (event.record.tokenKey() !== before || !ai.checkCanConnect(event.record)) {
    ai.forgetConnections(event.app, event.record.id);
  }
}, 'users');
