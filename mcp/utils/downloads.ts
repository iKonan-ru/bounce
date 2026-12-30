import { randomBytes } from 'node:crypto';
import {
  DOWNLOAD_KEY_BYTES,
  DOWNLOAD_MS,
  DOWNLOAD_PATH,
} from '../constants/files';
import type { Download, FileEntry } from '../types/files';

/** Действующие ссылки: только в памяти, с перезапуском сервера пропадают */
const downloads = new Map<string, Download>();

/** Путь временной ссылки на файл; имя в конце - для приложений, которые узнают вид файла по нему */
export function createDownload(token: string, entry: FileEntry): string {
  const key = randomBytes(DOWNLOAD_KEY_BYTES).toString('base64url');
  downloads.set(key, {
    token,
    fileId: entry.file_id,
    expiresAt: Date.now() + DOWNLOAD_MS,
  });

  return `${DOWNLOAD_PATH}${key}/${encodeURIComponent(entry.name)}`;
}

/** Ссылка по пути запроса; просроченной и чужой нет */
export function findDownload(path: string): Download | undefined {
  const [key = ''] = path.slice(DOWNLOAD_PATH.length).split('/');
  const download = downloads.get(key);

  return download && download.expiresAt > Date.now() ? download : undefined;
}

/** Забыть просроченные ссылки */
export function forgetExpiredDownloads(): void {
  for (const [key, download] of downloads) {
    if (download.expiresAt <= Date.now()) {
      downloads.delete(key);
    }
  }
}
