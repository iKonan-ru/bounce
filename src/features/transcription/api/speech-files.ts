// Движок и модель расшифровки: скачиваются со своего сайта один раз и остаются на устройстве.
import {
  FAST_ENGINE_NAME,
  FAST_ENGINE_PROBE,
  PLAIN_ENGINE_NAME,
  SPEECH_CACHE,
  SPEECH_CACHE_PREFIX,
  SPEECH_FILE_NAMES,
  SPEECH_URL,
} from '../constants/speech-files';
import type { SpeechFiles } from '../types/transcription';
import { SpeechFile } from '../types/transcription';

/** Адрес файла */
function getUrl(name: string): string {
  return `${SPEECH_URL}/${name}`;
}

/** Адрес сборки движка, которую понимает этот браузер */
function getEngineUrl(): string {
  return getUrl(
    WebAssembly.validate(FAST_ENGINE_PROBE)
      ? FAST_ENGINE_NAME
      : PLAIN_ENGINE_NAME
  );
}

/** Модель уже на устройстве */
export async function checkIsModelSaved(): Promise<boolean> {
  const cache = await caches.open(SPEECH_CACHE);
  const urls = [
    getEngineUrl(),
    ...Object.values(SPEECH_FILE_NAMES).map(getUrl),
  ];
  const saved = await Promise.all(urls.map((url) => cache.match(url)));

  return saved.every(Boolean);
}

/** Модель прежней версии больше не нужна */
async function dropOldModels(): Promise<void> {
  for (const name of await caches.keys()) {
    if (name.startsWith(SPEECH_CACHE_PREFIX) && name !== SPEECH_CACHE) {
      await caches.delete(name);
    }
  }
}

/** Файл с устройства, а в первый раз - с сайта; onBytes - сколько ещё получено */
async function readFile(
  url: string,
  signal: AbortSignal,
  onBytes: (count: number) => void
): Promise<Blob> {
  const cache = await caches.open(SPEECH_CACHE);
  const saved = await cache.match(url);

  if (saved) {
    const blob = await saved.blob();
    onBytes(blob.size);

    return blob;
  }

  const response = await fetch(url, { signal });
  // вместо файла, которого нет, PocketBase отдаёт страницу приложения
  const isPage = response.headers.get('content-type')?.includes('text/html');

  if (!response.ok || !response.body || isPage) {
    throw new Error(`не скачался ${url}: ${response.status}`);
  }

  const parts: Uint8Array<ArrayBuffer>[] = [];
  const reader = response.body.getReader();
  let part = await reader.read();
  while (!part.done) {
    parts.push(part.value);
    onBytes(part.value.length);
    part = await reader.read();
  }

  const blob = new Blob(parts);
  // нет места на устройстве - расшифруется и так, но в следующий раз скачается снова
  await cache.put(url, new Response(blob)).catch(console.error);

  return blob;
}

/** Распаковать .gz */
function unzip(blob: Blob): Promise<ArrayBuffer> {
  return new Response(
    blob.stream().pipeThrough(new DecompressionStream('gzip'))
  ).arrayBuffer();
}

/** Движок и модель, готовые к запуску */
export async function loadSpeechFiles(
  signal: AbortSignal,
  onBytes: (count: number) => void
): Promise<SpeechFiles> {
  await dropOldModels();
  const read = (url: string): Promise<Blob> => readFile(url, signal, onBytes);
  const readModel = async (file: SpeechFile): Promise<ArrayBuffer> =>
    unzip(await read(getUrl(SPEECH_FILE_NAMES[file])));

  const engine = await (await read(getEngineUrl())).arrayBuffer();

  return {
    engine,
    [SpeechFile.Model]: await readModel(SpeechFile.Model),
    [SpeechFile.Pauses]: await readModel(SpeechFile.Pauses),
    [SpeechFile.Paragraphs]: await readModel(SpeechFile.Paragraphs),
  };
}
