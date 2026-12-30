import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { AUDIO_CACHE } from './src/shared/constants/audio-cache';

/**
 * PocketBase в разработке
 *
 * Он слушает 127.0.0.1:8090, Vite проксирует к нему API и админку: приложение и в dev, и на бою
 * ходит к PocketBase по своему же адресу
 */
const POCKETBASE_URL = 'http://127.0.0.1:8090';

/** Порт Vite в разработке */
const DEV_PORT = 5173;

/** Кэш картинок service worker (тот же, что FILES_CACHE в shared/api/offline.ts) */
const FILES_CACHE = 'bounce-files';

/**
 * Цвет заставки и рамки до загрузки страницы - цвет фона тёмной темы
 *
 * Манифест знает один цвет; дальше цвет рамки меняется вместе с темой (features/theme)
 */
const MANIFEST_COLOR = '#161a22';

/** Секунд в сутках */
const DAY_SECONDS = 24 * 60 * 60;

/** Сколько дней хранятся картинки */
const FILES_MAX_AGE_DAYS = 30;

/** Сколько картинок хранится */
const FILES_MAX_ENTRIES = 500;

/** Сколько дней хранится аудио */
const AUDIO_MAX_AGE_DAYS = 60;

/** Сколько записей хранится: финальные версии бывают по сотне мегабайт, держим немного */
const AUDIO_MAX_ENTRIES = 40;

/** Кэшируются только полные удачные ответы */
const CACHEABLE_STATUSES = [200];

/** API и админка PocketBase, сервер MCP - всегда в сеть, в кэш service worker их не берёт */
const NETWORK_ONLY_PATHS = [/^\/api\//, /^\/_\//, /^\/mcp\b/];

/** Предупреждение о размере бандла: приложение целиком в кэше, один бандл около 300 КБ gzip - пока терпимо */
const CHUNK_SIZE_WARNING_KB = 700;

/** Показ push-уведомлений: отдельный файл, который service worker подключает к себе */
const PUSH_SCRIPT = 'push-sw.js';

/** Отпечаток файла в адресе: после правки браузер не возьмёт прежний из своего кэша */
const PUSH_SCRIPT_HASH = createHash('sha256')
  .update(readFileSync(new URL(`./public/${PUSH_SCRIPT}`, import.meta.url)))
  .digest('hex')
  .slice(0, 8);

/** Параметры запроса service worker */
interface RequestParams {
  request: Request;
}

/** Параметры адреса service worker */
interface UrlParams {
  url: URL;
}

/** Параметры ответа service worker */
interface ResponseParams {
  response: Response;
}

// Функции правил кэша ниже workbox переносит в service worker текстом (через toString), поэтому
// внутри них только литералы: константы и импорты этого файла в service worker не попадут.

/**
 * Ключ кэша - адрес без файлового токена: токен живёт час, файл - пока его не заменят
 *
 * Заголовки остаются: по Range из них workbox отдаёт из кэша только нужный кусок, без него - весь файл
 */
function getCacheKey({ request }: RequestParams): Promise<Request> {
  const cacheUrl = new URL(request.url);
  cacheUrl.searchParams.delete('token');

  return Promise.resolve(
    new Request(cacheUrl.href, { headers: request.headers })
  );
}

/** Картинка из файлов PocketBase */
function checkIsImageFile({ url }: UrlParams): boolean {
  const isFile = url.pathname.startsWith('/api/files/');

  return isFile && /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(url.pathname);
}

/**
 * Аудио из файлов PocketBase
 *
 * Мимо service worker идут ссылка на скачивание (?download) - у неё свой заголовок с именем файла - и
 * поток плеера (?stream, shared/api/audio-cache.ts): через service worker он прерывался
 */
function checkIsAudioFile({ url }: UrlParams): boolean {
  const isFile = url.pathname.startsWith('/api/files/');
  const isAudio = /\.(mp3|wav|flac|m4a|mp4|aac|ogg|oga|opus|webm)$/i.test(
    url.pathname
  );

  const isDirect =
    url.searchParams.has('download') || url.searchParams.has('stream');

  return [isFile, isAudio, !isDirect].every(Boolean);
}

/** Большой файл в кэш не кладётся: предел 60 МБ - тот же, что AUDIO_CACHE_MAX в shared/api/audio-cache.ts */
function filterLargeAudio({
  response,
}: ResponseParams): Promise<Response | null> {
  const size = Number(response.headers.get('content-length') ?? 0);

  if (size > 60 * 1024 * 1024) {
    return Promise.resolve(null);
  }

  return Promise.resolve(response);
}

/** Параметры проверки кэшируемого файла */
interface NoteFileParams extends RequestParams {
  response?: Response;
  cachedResponse?: Response;
}

/** Кэш заметок разрешен только по последнему снимку доступа приложения */
async function filterNoteFile({
  request,
  response,
  cachedResponse,
}: NoteFileParams): Promise<Response | null> {
  const parts = new URL(request.url).pathname.split('/');
  const result = response ?? cachedResponse ?? null;

  if (parts[3] !== 'pbc_3395098727' && parts[3] !== 'notes') {
    return result;
  }

  const access = await caches.open('bounce-note-access');
  const saved = await access.match('/__bounce_note_access__');
  const ids: string[] = saved ? await saved.json() : [];

  return ids.includes(parts[4] ?? '') ? result : null;
}

/**
 * Закрытый файл перепроверяется сервером, а не берется из HTTP-кэша браузера
 *
 * Запрос собирается заново по адресу: из копии запроса плеера браузер убирает Range
 */
function fetchNoteFresh({ request }: RequestParams): Promise<Request> {
  const parts = new URL(request.url).pathname.split('/');

  if (parts[3] === 'pbc_3395098727' || parts[3] === 'notes') {
    return Promise.resolve(
      new Request(request.url, { headers: request.headers, cache: 'no-store' })
    );
  }

  return Promise.resolve(request);
}

/** Запоздалая запись в кэш после отзыва тоже удаляется */
async function purgeLateNoteFile({
  request,
  cacheName,
}: RequestParams & { cacheName: string }): Promise<void> {
  const parts = new URL(request.url).pathname.split('/');

  if (parts[3] !== 'pbc_3395098727' && parts[3] !== 'notes') {
    return;
  }

  const access = await caches.open('bounce-note-access');
  const saved = await access.match('/__bounce_note_access__');
  const ids: string[] = saved ? await saved.json() : [];

  if (!ids.includes(parts[4] ?? '')) {
    const files = await caches.open(cacheName);
    await files.delete(request);
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // новая версия не перезагружает открытую страницу сама: app/utils/update.ts
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bounce',
        short_name: 'Bounce',
        description: 'Производство песен: этапы, тексты, заметки',
        lang: 'ru',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: MANIFEST_COLOR,
        theme_color: MANIFEST_COLOR,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // из шрифта - только кириллица и латиница: остальные наборы глифов приложению не нужны
        globPatterns: [
          '**/*.{js,css,html,svg,png,webmanifest}',
          '**/onest-{cyrillic,cyrillic-ext,latin,latin-ext}-wght-*.woff2',
        ],
        importScripts: [`${PUSH_SCRIPT}?v=${PUSH_SCRIPT_HASH}`],
        navigateFallbackDenylist: NETWORK_ONLY_PATHS,
        cleanupOutdatedCaches: true,
        // первый service worker сразу берёт открытую страницу: иначе в первом сеансе на
        // устройстве кнопка "Обновить" ничего бы не сделала
        clientsClaim: true,
        // Картинки (обложки, аватары, снимки в заметках) остаются на устройстве и открываются без
        // сети. Ссылка на закрытый файл несёт токен, который живёт час (fileToken в схеме), поэтому
        // ключ кэша - адрес без токена. Имя файла в PocketBase меняется при каждой замене файла,
        // так что файл из кэша не устаревает.
        runtimeCaching: [
          {
            urlPattern: checkIsImageFile,
            handler: 'CacheFirst',
            options: {
              cacheName: FILES_CACHE,
              expiration: {
                maxEntries: FILES_MAX_ENTRIES,
                maxAgeSeconds: FILES_MAX_AGE_DAYS * DAY_SECONDS,
              },
              cacheableResponse: { statuses: CACHEABLE_STATUSES },
              plugins: [
                {
                  cacheKeyWillBeUsed: getCacheKey,
                  requestWillFetch: fetchNoteFresh,
                  cachedResponseWillBeUsed: filterNoteFile,
                  cacheWillUpdate: filterNoteFile,
                  cacheDidUpdate: purgeLateNoteFile,
                },
              ],
            },
          },
          // Аудио, которое уже слушали, играет с устройства, в том числе без сети. Кладёт его в кэш и
          // читает оттуда для плеера shared/api/audio-cache.ts; здесь - длительность записей в
          // ленте (Range) и срок хранения. rangeRequests читает файл целиком на каждый кусок,
          // поэтому большие файлы (длинные WAV) не кэшируются: телефону это стоило бы памяти.
          {
            urlPattern: checkIsAudioFile,
            handler: 'CacheFirst',
            options: {
              cacheName: AUDIO_CACHE,
              rangeRequests: true,
              expiration: {
                maxEntries: AUDIO_MAX_ENTRIES,
                maxAgeSeconds: AUDIO_MAX_AGE_DAYS * DAY_SECONDS,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: CACHEABLE_STATUSES },
              plugins: [
                {
                  cacheKeyWillBeUsed: getCacheKey,
                  cacheWillUpdate: filterLargeAudio,
                },
                {
                  requestWillFetch: fetchNoteFresh,
                  cachedResponseWillBeUsed: filterNoteFile,
                  cacheWillUpdate: filterNoteFile,
                  cacheDidUpdate: purgeLateNoteFile,
                },
              ],
            },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: DEV_PORT,
    proxy: {
      '/api': { target: POCKETBASE_URL, changeOrigin: false },
      '/_': { target: POCKETBASE_URL, changeOrigin: false },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB,
  },
});
