import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import type { OAuthTokenVerifier } from '@modelcontextprotocol/server';
import { DOWNLOAD_HEADERS } from '../constants/files';
import { NOT_FOUND_STATUS, TOO_MANY_STATUS } from '../constants/mcp';
import type { Reader } from '../types/mcp';
import { findDownload } from '../utils/downloads';
import { checkIsWithinLimit } from '../utils/limit';
import { findFile, openFile } from './files';

/** Знаки, которые encodeURIComponent не меняет, а заголовок не допускает */
const UNSAFE_CHARS_RE = /['()*]/g;

/** Файл всегда скачивается, а не открывается на сайте */
function getDisposition(name: string): string {
  const encoded = encodeURIComponent(name).replace(
    UNSAFE_CHARS_RE,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );

  return `attachment; filename*=UTF-8''${encoded}`;
}

/**
 * Скачивание по временной ссылке
 *
 * Права проверяются заново: отключённое подключение и закрытая заметка файл уже не отдадут
 */
export async function sendFile(
  request: IncomingMessage,
  response: ServerResponse,
  verifier: OAuthTokenVerifier,
  openReader: (session: unknown) => Promise<Reader>
): Promise<void> {
  const { method = '', url = '' } = request;
  const download = findDownload(url.split('?')[0] ?? '');

  if (!download || !['GET', 'HEAD'].includes(method)) {
    response.writeHead(NOT_FOUND_STATUS).end();

    return;
  }

  const authInfo = await verifier.verifyAccessToken(download.token);

  if (!checkIsWithinLimit(authInfo.clientId)) {
    response.writeHead(TOO_MANY_STATUS, { 'Retry-After': '60' }).end();

    return;
  }

  const reader = await openReader(authInfo.extra?.session);
  const entry = await findFile(reader, download.fileId);
  const file = await openFile(reader, entry, {
    method,
    range: request.headers.range,
  });

  for (const name of DOWNLOAD_HEADERS) {
    const value = file.headers.get(name);

    if (value) {
      response.setHeader(name, value);
    }
  }

  response.writeHead(file.status, {
    'Cache-Control': 'private, no-store',
    'Content-Disposition': getDisposition(entry.name),
    'X-Content-Type-Options': 'nosniff',
  });

  if (!file.body) {
    response.end();

    return;
  }

  // это один и тот же поток, но типы браузера и Node для него разные
  const body = file.body as ReadableStream;
  await pipeline(Readable.fromWeb(body), response);
}
