// Аудио на устройстве: запись, которую запустили, скачивается целиком в кэш bounce-audio и при
// следующем запуске играет оттуда - без сети и без повторной загрузки. Сам плеер просит файл
// кусками, а куски в кэш не попадают, поэтому файл скачивается отдельным запросом, когда запись
// уже играет. Канал при этом уступается плееру: пока у него нет запаса звука, загрузка стоит, иначе
// на мобильной сети звук прерывался. Скачивается одна запись за раз: другая запись, остановка
// плеера или выход отменяют загрузку.
import {
  AUDIO_CACHE,
  DOWNLOAD_CHECK_MS,
  DOWNLOADING_FRACTION_MAX,
  PROGRESS_STEP,
  FULL_FRACTION,
  AUDIO_CACHE_MAX,
  STREAM_PARAM,
} from '../constants/audio-cache';
import type { AudioDownload, KeepAudioOptions } from '../types/audio-cache';
import { delay } from '../utils/timers';
import { checkCanReadNoteFile } from './note-files';

/** Загрузка, которая идёт сейчас; null - ничего не качается */
let currentDownload: AudioDownload | null = null;

/** Ключ кэша - адрес без файлового токена: токен живёт час, файл - пока его не заменят */
export function getAudioCacheKey(url: string): string {
  const cacheUrl = new URL(url, location.href);
  cacheUrl.searchParams.delete('token');
  cacheUrl.searchParams.delete(STREAM_PARAM);

  return cacheUrl.href;
}

/** Запись из кэша устройства; нет её или доступ к заметке закрыт - undefined */
async function findCached(url: string): Promise<Response | undefined> {
  if (typeof caches === 'undefined' || !(await checkCanReadNoteFile(url))) {
    return undefined;
  }

  try {
    return await caches.match(getAudioCacheKey(url), {
      cacheName: AUDIO_CACHE,
    });
  } catch {
    return undefined;
  }
}

/** Адрес файла, который браузер читает прямо из сети, мимо service worker */
function getStreamUrl(url: string): string {
  const streamUrl = new URL(url, location.href);
  streamUrl.searchParams.set(STREAM_PARAM, '1');

  return streamUrl.href;
}

/** Файл записи с устройства; не сохранена - null */
export async function readCachedAudio(url: string): Promise<Blob | null> {
  const cached = await findCached(url);

  return (await cached?.blob().catch(() => null)) ?? null;
}

/** Адрес для чтения кусками: сохранённая запись - через service worker, остальные - прямо из сети */
export async function getAudioUrl(url: string): Promise<string> {
  return (await findCached(url)) ? url : getStreamUrl(url);
}

/** Остановить загрузку записи на устройство */
export function stopKeepingAudio(): void {
  if (currentDownload) {
    currentDownload.abort.abort();
  }

  currentDownload = null;
}

/**
 * Тело ответа для кэша: отдаётся кусками, пока у плеера есть запас звука, и сообщает скачанную долю
 *
 * В память файл не собирается: следующий кусок читается, когда предыдущий записан
 */
function createGatedBody(
  reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>>,
  total: number,
  signal: AbortSignal,
  { onProgress, checkCanDownload }: KeepAudioOptions
): ReadableStream<Uint8Array<ArrayBuffer>> {
  let loadedBytes = 0;
  let reportedFraction = 0;

  return new ReadableStream(
    {
      async pull(controller) {
        await waitForTurn(signal, checkCanDownload);
        const part = await reader.read();

        if (part.done) {
          controller.close();

          return;
        }

        controller.enqueue(part.value);
        loadedBytes += part.value.byteLength;
        const fraction =
          total > 0
            ? Math.min(loadedBytes / total, DOWNLOADING_FRACTION_MAX)
            : 0;

        if (fraction - reportedFraction >= PROGRESS_STEP) {
          reportedFraction = fraction;
          onProgress(fraction);
        }
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 }
  );
}

/** Ждать запаса звука у плеера; загрузку отменили - ошибка */
async function waitForTurn(
  signal: AbortSignal,
  checkCanDownload: () => boolean
): Promise<void> {
  while (!signal.aborted && !checkCanDownload()) {
    await delay(DOWNLOAD_CHECK_MS);
  }

  signal.throwIfAborted();
}

/** Положить ответ в кэш; доступ к заметке закрыли, пока файл качался, - убрать */
async function saveToCache(url: string, response: Response): Promise<void> {
  const key = getAudioCacheKey(url);
  const cache = await caches.open(AUDIO_CACHE);
  await cache.put(key, response);

  if (!(await checkCanReadNoteFile(url))) {
    await cache.delete(key);

    return;
  }

  // чтение через service worker ставит файл на учёт: срок и число файлов в кэше считает workbox
  const counted = await fetch(key);
  await counted.body?.cancel();
}

/** Скачать запись на устройство; onProgress - доля скачанного (0..1) для полосы плеера, 1 - запись уже на устройстве */
export async function keepAudio(
  url: string,
  options: KeepAudioOptions
): Promise<void> {
  // без service worker приложение без сети не откроется - сохранять незачем
  const hasServiceWorker = Boolean(navigator.serviceWorker?.controller);

  if (typeof caches === 'undefined' || !hasServiceWorker) {
    return;
  }

  const key = getAudioCacheKey(url);

  if (currentDownload?.key === key) {
    return;
  }

  stopKeepingAudio();
  const download: AudioDownload = { key, abort: new AbortController() };
  currentDownload = download;
  const { signal } = download.abort;
  try {
    await waitForTurn(signal, options.checkCanDownload);
    // no-store: вторая копия закрытого файла в HTTP-кэше браузера не нужна
    const response = await fetch(getStreamUrl(url), {
      signal,
      cache: 'no-store',
    });
    const total = Number(response.headers.get('content-length') ?? 0);

    // большой файл телефону не сохранить - не качаем его зря
    if (!response.ok || !response.body || total > AUDIO_CACHE_MAX) {
      download.abort.abort();

      return;
    }

    const body = createGatedBody(
      response.body.getReader(),
      total,
      signal,
      options
    );
    await saveToCache(url, new Response(body, { headers: response.headers }));
    options.onProgress((await findCached(url)) ? FULL_FRACTION : 0);
  } catch (error) {
    // отменили: включили другую запись или остановили эту
    if (!signal.aborted) {
      // нет сети или не хватило места - запись просто будет грузиться из сети
      console.error(error);
      options.onProgress(0);
    }
  } finally {
    if (currentDownload === download) {
      currentDownload = null;
    }
  }
}
