import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CallToolResult } from '@modelcontextprotocol/server';
import {
  AUDIO_BITRATE,
  AUDIO_FORMATS,
  AUDIO_MAX_BYTES,
  AUDIO_PROTOCOLS,
  AUDIO_SECONDS,
  AUDIO_TIMEOUT_MS,
  AUDIO_TYPE,
} from '../constants/audio';
import type { Reader } from '../types/mcp';
import { findFile, getFileUrl } from './files';

const run = promisify(execFile);

/** Бит в байте */
const BYTE_BITS = 8;

/** Уже сжимается другая запись: процессор на сервере один */
let isBusy = false;

/** Часть записи в MP3 */
async function compress(url: string, start: number): Promise<Buffer> {
  if (isBusy) {
    throw new Error('Готовится другая запись, повторите через минуту.');
  }

  isBusy = true;

  try {
    const { stdout } = await run(
      'ffmpeg',
      [
        ...['-nostdin', '-loglevel', 'error', '-threads', '1'],
        ...['-protocol_whitelist', AUDIO_PROTOCOLS],
        ...['-format_whitelist', AUDIO_FORMATS],
        ...['-ss', String(start), '-i', url, '-t', String(AUDIO_SECONDS)],
        ...['-map', '0:a:0', '-map_metadata', '-1', '-ac', '2', '-ar', '44100'],
        ...['-b:a', String(AUDIO_BITRATE), '-write_xing', '0'],
        ...['-id3v2_version', '0', '-f', 'mp3', 'pipe:1'],
      ],
      {
        encoding: 'buffer',
        maxBuffer: AUDIO_MAX_BYTES,
        timeout: AUDIO_TIMEOUT_MS,
        killSignal: 'SIGKILL',
      }
    );

    return stdout;
  } catch {
    // в тексте ошибки ffmpeg есть адрес с токеном: наружу и в журнал он не идёт
    throw new Error('В файле нет звука, или он не читается.');
  } finally {
    isBusy = false;
  }
}

/** Звук файла для модели, которая умеет слушать */
export async function readAudio(
  reader: Reader,
  fileId: string,
  start = 0
): Promise<CallToolResult['content']> {
  const entry = await findFile(reader, fileId);
  const audio = await compress(await getFileUrl(reader, entry), start);

  if (audio.length === 0) {
    throw new Error('Запись короче: с этого места звука нет.');
  }

  const seconds = Math.round((audio.length * BYTE_BITS) / AUDIO_BITRATE);
  const about = {
    name: entry.name,
    kind: entry.kind,
    from_seconds: start,
    seconds,
    // часть полная - запись может продолжаться
    next_start_seconds:
      seconds >= AUDIO_SECONDS ? start + AUDIO_SECONDS : undefined,
    note: 'Звук сжат в MP3 для прослушивания; оригинал - через get_file.',
  };

  return [
    { type: 'text', text: JSON.stringify(about) },
    { type: 'audio', data: audio.toString('base64'), mimeType: AUDIO_TYPE },
  ];
}
