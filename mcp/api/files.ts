import type { Note } from '@/entities/note';
import type { Song } from '@/entities/song';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import { Collections, getCollection } from '@/shared/api';
import type { AbstractObject } from '@/shared/types';
import type { CallToolResult } from '@modelcontextprotocol/server';
import {
  DOWNLOAD_MINUTES,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  TEXT_MAX_BYTES,
  TEXT_NAME_RE,
  THUMBS,
} from '../constants/files';
import { RANGE_STATUS } from '../constants/mcp';
import type { FileEntry, FileQuery } from '../types/files';
import type { Reader } from '../types/mcp';
import {
  getNoteFiles,
  getProjectFiles,
  getSongFiles,
  getVideoFiles,
  getVideoPostFiles,
} from '../utils/files';
import { checkHasRelease } from '../utils/views';
import { getProject } from './reader';

/** Содержимое ответа инструмента */
type Content = CallToolResult['content'];

/** Файлы записи, доступной человеку; личные и адресные заметки закрыты и здесь */
async function listRecordFiles(
  reader: Reader,
  collection: string,
  id: string
): Promise<FileEntry[]> {
  const { client } = reader;

  switch (collection) {
    case Collections.Projects: {
      return getProjectFiles(getProject(reader, id));
    }
    case Collections.Songs: {
      const song = await getCollection(client, Collections.Songs).getOne<Song>(
        id
      );

      return getSongFiles(
        song,
        checkHasRelease(getProject(reader, song.project))
      );
    }
    case Collections.Videos: {
      const video = await getCollection(
        client,
        Collections.Videos
      ).getOne<Video>(id);
      getProject(reader, video.project);

      return getVideoFiles(video);
    }
    case Collections.VideoPosts: {
      const post = await getCollection(
        client,
        Collections.VideoPosts
      ).getOne<VideoPost>(id);
      getProject(reader, post.project);

      return getVideoPostFiles(post);
    }
    case Collections.Notes: {
      const note = await getCollection(client, Collections.Notes).getOne<Note>(
        id
      );
      getProject(reader, note.project);

      return note.visibility === 'project' ? getNoteFiles(note) : [];
    }
    default: {
      return [];
    }
  }
}

/** Файл по id из ответов инструментов; закрытого, удалённого и чужого нет */
export async function findFile(
  reader: Reader,
  fileId: string
): Promise<FileEntry> {
  const [collection = '', recordId = ''] = fileId.split('/');
  const files = await listRecordFiles(reader, collection, recordId);
  const entry = files.find((file) => file.file_id === fileId);

  if (!entry) {
    throw new Error('Файл не найден или нет доступа.');
  }

  return entry;
}

/** Адрес файла в PocketBase с токеном человека: только внутри сервера */
export async function getFileUrl(
  { client }: Reader,
  { file_id: fileId }: FileEntry,
  thumb?: string
): Promise<string> {
  const query = new URLSearchParams({ token: await client.files.getToken() });

  if (thumb) {
    query.set('thumb', thumb);
  }

  return client.buildURL(`/api/files/${fileId}?${query.toString()}`);
}

/** Содержимое файла из PocketBase */
export async function openFile(
  reader: Reader,
  entry: FileEntry,
  { method = 'GET', range, thumb }: FileQuery = {}
): Promise<Response> {
  return fetch(await getFileUrl(reader, entry, thumb), {
    method,
    headers: range ? { Range: range } : {},
  });
}

/** Вид содержимого без кодировки */
function getType(response: Response): string {
  return response.headers.get('content-type')?.split(';')[0] ?? '';
}

/** Размер содержимого, байты */
function getSize(response: Response): number {
  return Number(response.headers.get('content-length'));
}

/** Текст файла; старые русские файлы бывают в windows-1251 */
function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1251').decode(bytes);
  }
}

/** Картинка для модели: сам файл или его уменьшенная копия */
async function readImage(
  reader: Reader,
  entry: FileEntry,
  original: Response
): Promise<Content> {
  let response = original;

  if (getSize(original) > IMAGE_MAX_BYTES) {
    await original.body?.cancel();
    const [collection = ''] = entry.file_id.split('/');
    response = await openFile(reader, entry, { thumb: THUMBS[collection] });
  }

  const mimeType = getType(response);
  const isShowable =
    response.ok &&
    IMAGE_TYPES.has(mimeType) &&
    getSize(response) <= IMAGE_MAX_BYTES;

  if (!isShowable) {
    await response.body?.cancel();

    return [];
  }

  const data = Buffer.from(await response.arrayBuffer()).toString('base64');

  return [{ type: 'image', data, mimeType }];
}

/** Что модель увидит сразу: картинку или текст; остальное - только по ссылке */
async function readContent(
  reader: Reader,
  entry: FileEntry,
  response: Response
): Promise<Content> {
  if (IMAGE_TYPES.has(getType(response))) {
    return readImage(reader, entry, response);
  }

  if (TEXT_NAME_RE.test(entry.name) && getSize(response) <= TEXT_MAX_BYTES) {
    return [{ type: 'text', text: decodeText(await response.arrayBuffer()) }];
  }

  await response.body?.cancel();

  return [];
}

/** Файл: сведения со ссылкой на скачивание, а картинка и текст - сразу */
export async function readFile(
  reader: Reader,
  fileId: string,
  createLink: (entry: FileEntry) => string
): Promise<Content> {
  const entry = await findFile(reader, fileId);
  const response = await openFile(reader, entry);

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Файл не открылся, попробуйте позже.');
  }

  const about = {
    name: entry.name,
    kind: entry.kind,
    type: getType(response),
    size_bytes: getSize(response),
    download_url: createLink(entry),
    download_minutes: DOWNLOAD_MINUTES,
  };

  return [
    { type: 'text', text: JSON.stringify(about) },
    ...(await readContent(reader, entry, response)),
  ];
}

/** Часть исходного файла в Base64: приложение без доступа к ссылке собирает файл из частей */
export async function readChunk(
  reader: Reader,
  fileId: string,
  offset: number,
  length: number
): Promise<AbstractObject> {
  const entry = await findFile(reader, fileId);
  const response = await openFile(reader, entry, {
    range: `bytes=${offset}-${offset + length - 1}`,
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(
      response.status === RANGE_STATUS
        ? 'Файл короче: с этого места данных нет.'
        : 'Файл не открылся, попробуйте позже.'
    );
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  // "bytes 0-99/1000": после черты - размер всего файла
  const total = Number(response.headers.get('content-range')?.split('/')[1]);
  const end = offset + bytes.length;

  return {
    name: entry.name,
    type: getType(response),
    offset,
    length: bytes.length,
    size_bytes: total,
    // у последней части продолжения нет
    next_offset: end < total ? end : undefined,
    data_base64: bytes.toString('base64'),
  };
}
