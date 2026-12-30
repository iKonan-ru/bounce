import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CallToolResult } from '@modelcontextprotocol/server';
import {
  AUDIO_FORMATS,
  AUDIO_HIGH,
  AUDIO_MAX_BYTES,
  AUDIO_NORMAL,
  AUDIO_PROTOCOLS,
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
async function compress(
  url: string,
  start: number,
  quality: typeof AUDIO_NORMAL
): Promise<Buffer> {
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
        ...['-ss', String(start), '-i', url, '-t', String(quality.seconds)],
        ...['-map', '0:a:0', '-map_metadata', '-1', '-ac', '2', '-ar', '44100'],
        ...['-b:a', String(quality.bitrate), '-write_xing', '0'],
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
  start = 0,
  isHigh = false
): Promise<CallToolResult['content']> {
  const entry = await findFile(reader, fileId);
  const quality = isHigh ? AUDIO_HIGH : AUDIO_NORMAL;
  const url = await getFileUrl(reader, entry);
  const audio = await compress(url, start, quality);

  if (audio.length === 0) {
    throw new Error('Запись короче: с этого места звука нет.');
  }

  const seconds = Math.round((audio.length * BYTE_BITS) / quality.bitrate);
  const about = {
    name: entry.name,
    kind: entry.kind,
    from_seconds: start,
    seconds,
    // часть полная - запись может продолжаться
    next_start_seconds:
      seconds >= quality.seconds ? start + quality.seconds : undefined,
    bitrate_kbps: quality.bitrate / 1000,
    note: 'Звук сжат в MP3 для прослушивания. Измерять громкость, пики и спектр - по оригиналу из get_file.',
  };

  return [
    { type: 'text', text: JSON.stringify(about) },
    { type: 'audio', data: audio.toString('base64'), mimeType: AUDIO_TYPE },
  ];
}
