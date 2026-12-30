import { ClientResponseError } from 'pocketbase';
import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/server';
import { McpServer } from '@modelcontextprotocol/server';
import { readAudio } from '../api/audio';
import { readChunk, readFile } from '../api/files';
import { listEvents, listNotes, listTodos, search } from '../api/lists';
import { listMaterials, readMaterial } from '../api/materials';
import { CHUNK_MAX_BYTES } from '../constants/files';
import { INSTRUCTIONS, NOT_FOUND_STATUS, SCOPE } from '../constants/mcp';
import { NOTES_MAX } from '../constants/records';
import type { FileEntry } from '../types/files';
import type { Reader } from '../types/mcp';
import { getProjectView } from './views';

/**
 * Общее для всех инструментов
 *
 * Все только читают, и приложения ИИ не спрашивают разрешение на каждый вызов. По securitySchemes
 * ChatGPT узнаёт, что нужен вход через Bounce
 */
const READ_ONLY = {
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  _meta: { securitySchemes: [{ type: 'oauth2', scopes: [SCOPE] }] },
};

/** Id записи PocketBase */
const ID = z.string().regex(/^[a-z0-9]{1,20}$/);

/** Проект вызова */
const PROJECT_ID = ID.optional().describe(
  'Id проекта из list_projects; без него - все доступные проекты'
);

/** Файл */
const FILE_ID = z
  .string()
  .min(1)
  .max(400)
  .describe('file_id из list_projects, get_material или list_notes');

/** Предел начала записи: сутки, секунды */
const START_MAX = 86_400;

/** Вид материала */
const KIND = z.enum(['song', 'video', 'task']);

/** День */
const DAY = z.iso.date().optional();

/** Почему не получилось - словами, без внутренних подробностей */
function getProblem(error: unknown): string {
  if (!(error instanceof ClientResponseError)) {
    return error instanceof Error ? error.message : 'Неизвестная ошибка.';
  }

  if (error.status === NOT_FOUND_STATUS) {
    return 'Запись не найдена или нет доступа.';
  }

  return 'Bounce сейчас не отвечает, попробуйте позже.';
}

/** Ответ инструмента или причина отказа */
async function respondWith(
  read: () => Promise<CallToolResult['content']>
): Promise<CallToolResult> {
  try {
    return { content: await read() };
  } catch (error) {
    return {
      content: [{ type: 'text', text: getProblem(error) }],
      isError: true,
    };
  }
}

/** Ответ с данными: JSON */
function respond(read: () => Promise<unknown>): Promise<CallToolResult> {
  return respondWith(async () => [
    { type: 'text', text: JSON.stringify(await read()) },
  ]);
}

/** Сервер MCP одного запроса: читает данные по правам того, чьё подключение */
export function createServer(
  openReader: () => Promise<Reader>,
  createLink: (entry: FileEntry) => string
): McpServer {
  const server = new McpServer(
    { name: 'bounce', title: 'Bounce', version: '1.0.0' },
    { instructions: INSTRUCTIONS }
  );

  server.registerTool(
    'list_projects',
    {
      title: 'Проекты',
      description:
        'Проекты пользователя: разделы, люди с ролями, ссылки. Отсюда берутся id проектов.',
      ...READ_ONLY,
    },
    () =>
      respond(async () => {
        const reader = await openReader();

        return [...reader.projects.values()].map((project) =>
          getProjectView(reader, project)
        );
      })
  );

  server.registerTool(
    'list_materials',
    {
      title: 'Материалы',
      description:
        'Песни, видео и карточки задач: статус, сколько этапов закрыто и что в работе. Текст песни, сценарий и сами этапы - в get_material.',
      inputSchema: z.object({
        project_id: PROJECT_ID,
        kind: KIND.optional().describe('Только один вид материалов'),
      }),
      ...READ_ONLY,
    },
    ({ project_id: projectId, kind }) =>
      respond(async () => listMaterials(await openReader(), projectId, kind))
  );

  server.registerTool(
    'get_material',
    {
      title: 'Материал целиком',
      description:
        'Одна песня, видео или карточка задачи: этапы с чек-листами, сроки, исполнители, дела, публикации, текст песни или сценарий. Заметки - в list_notes.',
      inputSchema: z.object({
        kind: KIND,
        id: ID.describe('Id из list_materials или search'),
      }),
      ...READ_ONLY,
    },
    ({ kind, id }) =>
      respond(async () => readMaterial(await openReader(), kind, id))
  );

  server.registerTool(
    'list_todos',
    {
      title: 'Дела',
      description:
        'Что нужно сделать: дела, начатые, назначенные или со сроком этапы и публикации, по порядку сроков.',
      inputSchema: z.object({
        project_id: PROJECT_ID,
        only_mine: z
          .boolean()
          .optional()
          .describe('Только назначенное самому пользователю'),
        include_done: z
          .boolean()
          .optional()
          .describe('И сделанное: дела за две недели и вышедшие публикации'),
      }),
      ...READ_ONLY,
    },
    ({ project_id: projectId, only_mine: isMine, include_done: hasDone }) =>
      respond(async () =>
        listTodos(await openReader(), { projectId, isMine, hasDone })
      )
  );

  server.registerTool(
    'list_events',
    {
      title: 'Календарь',
      description:
        'События календаря за период, повторяющиеся - на каждый день. Сроки этапов и дел - в list_todos.',
      inputSchema: z.object({
        project_id: PROJECT_ID,
        from: DAY.describe('Первый день, без него - сегодня'),
        to: DAY.describe('Последний день, без него - 30 дней от первого'),
      }),
      ...READ_ONLY,
    },
    ({ project_id: projectId, from, to }) =>
      respond(async () => listEvents(await openReader(), projectId, from, to))
  );

  server.registerTool(
    'list_notes',
    {
      title: 'Заметки',
      description:
        'Общие заметки проектов, новые первыми: текст, автор, к чему относится, названия вложений.',
      inputSchema: z.object({
        project_id: PROJECT_ID,
        material_kind: KIND.optional().describe('Вместе с material_id'),
        material_id: ID.optional().describe(
          'Заметки одного материала вместе с его этапами'
        ),
        text: z.string().max(200).optional().describe('Слова из заметки'),
        page: z.int().min(1).optional(),
        limit: z.int().min(1).max(NOTES_MAX).optional(),
      }),
      ...READ_ONLY,
    },
    ({
      project_id: projectId,
      material_kind: kind,
      material_id: materialId,
      text,
      page,
      limit,
    }) =>
      respond(async () =>
        listNotes(await openReader(), {
          projectId,
          kind,
          materialId,
          text,
          page,
          limit,
        })
      )
  );

  server.registerTool(
    'get_file',
    {
      title: 'Файл',
      description:
        'Файл по file_id из list_projects, get_material или list_notes: обложка, трек, картинка, аудио или документ. Картинка и небольшой текстовый файл приходят сразу, для остальных - download_url: по нему файл скачивается без входа, пока ссылка действует.',
      inputSchema: z.object({ file_id: FILE_ID }),
      ...READ_ONLY,
    },
    ({ file_id: fileId }) =>
      respondWith(async () => readFile(await openReader(), fileId, createLink))
  );

  server.registerTool(
    'get_file_chunk',
    {
      title: 'Часть файла',
      description:
        'Часть исходного файла без сжатия в Base64 (data_base64), чтобы собрать его целиком, если download_url не открывается. Вызывай из кода и сохраняй на диск: в тексте чата Base64 бесполезен и займёт весь контекст. Следующая часть - с next_offset, его нет - файл закончился.',
      inputSchema: z.object({
        file_id: FILE_ID,
        offset: z.number().int().min(0).describe('С какого байта'),
        length: z
          .number()
          .int()
          .min(1)
          .max(CHUNK_MAX_BYTES)
          .describe('Сколько байтов, до 2 МБ (2097152)'),
      }),
      ...READ_ONLY,
    },
    ({ file_id: fileId, offset, length }) =>
      respond(async () => readChunk(await openReader(), fileId, offset, length))
  );

  server.registerTool(
    'listen_audio',
    {
      title: 'Прослушать запись',
      description:
        'Звук трека или аудио из заметки прямо в ответе, до пяти минут за вызов. Для разбора сведения и мастеринга - high_quality, до двух минут за вызов. Только для моделей, которые принимают аудио на вход: если твоя модель не умеет слушать, не вызывай, а скажи об этом и дай ссылку из get_file.',
      inputSchema: z.object({
        file_id: FILE_ID,
        start_seconds: z
          .number()
          .int()
          .min(0)
          .max(START_MAX)
          .optional()
          .describe('С какой секунды; для продолжения - next_start_seconds'),
        high_quality: z
          .boolean()
          .optional()
          .describe('MP3 320 кбит/с вместо 96'),
      }),
      ...READ_ONLY,
    },
    ({ file_id: fileId, start_seconds: start, high_quality: isHigh }) =>
      respondWith(async () =>
        readAudio(await openReader(), fileId, start, isHigh)
      )
  );

  server.registerTool(
    'search',
    {
      title: 'Поиск',
      description:
        'Поиск по словам во всех проектах: названия, тексты песен, сценарии, дела, публикации, события и общие заметки.',
      inputSchema: z.object({ query: z.string().min(2).max(200) }),
      ...READ_ONLY,
    },
    ({ query }) => respond(async () => search(await openReader(), query))
  );

  return server;
}
