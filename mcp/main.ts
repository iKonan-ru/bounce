// Сервер MCP: ChatGPT, Claude и другие приложения ИИ читают здесь данные Bounce от имени человека,
// который их подключил. Кто пришёл, узнаёт PocketBase (pb_hooks/ai.pb.js), он же проверяет права.
//
//   BOUNCE_URL       адрес сайта, например https://bounce.example.com
//   POCKETBASE_URL   адрес PocketBase напрямую, мимо Caddy
import { createServer as createHttpServer } from 'node:http';
import { MINUTE_MS } from '@/shared/constants';
import type { NodeIncomingMessageLike } from '@modelcontextprotocol/node';
import { toNodeHandler } from '@modelcontextprotocol/node';
import {
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  requireBearerAuth,
} from '@modelcontextprotocol/server';
import { createReader } from './api/reader';
import { createVerifier, parseSession } from './api/session';
import {
  BODY_MAX_BYTES,
  HEALTH_PATH,
  MCP_PATH,
  PORT,
  SCOPE,
  TOO_MANY_STATUS,
} from './constants/mcp';
import { createServer } from './utils/create-server';
import { checkIsWithinLimit, resetLimits } from './utils/limit';

/** Обязательная настройка */
function getSetting(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} не задан`);
  }

  return value.replace(/\/$/, '');
}

const siteUrl = getSetting('BOUNCE_URL');
const pocketbaseUrl = getSetting('POCKETBASE_URL');

const gate = requireBearerAuth({
  verifier: createVerifier(pocketbaseUrl),
  requiredScopes: [SCOPE],
  resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(
    new URL(`${siteUrl}${MCP_PATH}`)
  ),
});

const mcp = createMcpHandler(({ authInfo }) =>
  createServer(() =>
    createReader(pocketbaseUrl, siteUrl, parseSession(authInfo?.extra?.session))
  )
);

/** Запрос к MCP: сначала вход и частота, потом сам протокол */
async function handle(request: Request): Promise<Response> {
  const authInfo = await gate(request);

  if (authInfo instanceof Response) {
    return authInfo;
  }

  if (!checkIsWithinLimit(authInfo.clientId)) {
    return new Response(null, {
      status: TOO_MANY_STATUS,
      headers: { 'Retry-After': '60' },
    });
  }

  return mcp.fetch(request, { authInfo });
}

const onMcpRequest = toNodeHandler(
  { fetch: handle },
  { maxRequestBodySize: BODY_MAX_BYTES, onerror: console.error }
);

const server = createHttpServer((request, response) => {
  const path = request.url?.split('?')[0];

  if (path === MCP_PATH) {
    // тип библиотеки не допускает method: undefined, хотя сам запрос Node ей подходит
    void onMcpRequest(request as NodeIncomingMessageLike, response);

    return;
  }

  response.writeHead(path === HEALTH_PATH ? 200 : 404).end();
});

setInterval(resetLimits, MINUTE_MS).unref();
server.listen(PORT);

// Docker останавливает контейнер этим сигналом; без ответа ждал бы десять секунд
process.on('SIGTERM', () => {
  server.close();
  server.closeAllConnections();
});
