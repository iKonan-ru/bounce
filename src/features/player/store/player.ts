// Один плеер на всё приложение: запись играет дальше при переходах между страницами, а снизу
// видна полоса с ней. Плееры в заметках и в релизе - только пульты этого плеера.
import {
  pb,
  getAudioUrl,
  readCachedAudio,
  stopKeepingAudio,
  keepAudio,
} from '@/shared/api';
import { NOTE_ACCESS_EVENT, NOTES_COLLECTION_ID } from '@/shared/constants';
import {
  getNumberField,
  getField,
  fetchId3,
  getBaseName,
} from '@/shared/utils';
import {
  VOLUME_KEY,
  DEFAULT_VOLUME,
  IDLE_STATE,
  MP3_RE,
  PROBE_VOLUME,
  ARTWORK_SIZE,
  SEEK_STEP_SECONDS,
  BUFFER_RESERVE_SECONDS,
  SECONDS_IN_MINUTE,
} from '../constants/player';
import type {
  VolumeState,
  PlayerState,
  Track,
  AudioMeta,
} from '../types/player';

/** Громкость в пределах 0..1 */
function clampVolume(volume: number): number {
  return Math.min(1, Math.max(0, volume));
}

/** Сохранённая громкость; нет хранилища - громкость по умолчанию */
function readVolume(): VolumeState {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(VOLUME_KEY) ?? 'null'
    );
    const volume = getNumberField(stored, 'volume');

    if (volume === undefined) {
      return DEFAULT_VOLUME;
    }

    return {
      volume: clampVolume(volume),
      isMuted: getField(stored, 'muted') === true,
    };
  } catch {
    return DEFAULT_VOLUME;
  }
}

/** Состояние плеера */
export let state: PlayerState = { ...IDLE_STATE, ...readVolume() };

/** Подписчики состояния */
export const listeners = new Set<() => void>();

/** Элемент audio, создаётся при первом запуске */
let audioElement: HTMLAudioElement | null = null;

/** Обложка из тегов - временная ссылка, её освобождаем при смене записи */
let artworkUrl: string | null = null;

/** Ссылка на запись с устройства: освобождаем при смене записи */
let deviceUrl: string | null = null;

/** Токен файла живёт несколько минут: при ошибке чтения берём новый и продолжаем с того же места */
let wasRetried = false;

/** Обновить состояние и сообщить подписчикам */
function setState(patch: Partial<PlayerState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) {
    listener();
  }
}

/** Отметить, что запись не играет */
function markFailed(): void {
  setState({ isFailed: true });
}

/** Отметить, что запись не играет и остановилась */
function markStopped(): void {
  setState({ isFailed: true, isPlaying: false });
}

/** Освободить ссылку на обложку из тегов */
function releaseArtwork(): void {
  if (artworkUrl) {
    URL.revokeObjectURL(artworkUrl);
  }

  artworkUrl = null;
}

/** Освободить ссылку на запись с устройства */
function releaseDeviceUrl(): void {
  if (deviceUrl) {
    URL.revokeObjectURL(deviceUrl);
  }

  deviceUrl = null;
}

/**
 * У плеера есть запас звука - или он не играет
 *
 * Пока запаса нет, фоновая загрузка записи на устройство не занимает канал
 */
function checkHasReserve(): boolean {
  const element = audioElement;

  if (!element || element.paused || element.ended) {
    return true;
  }

  const { buffered, currentTime, duration } = element;
  for (let index = 0; index < buffered.length; index++) {
    const end = buffered.end(index);

    if (buffered.start(index) <= currentTime && end >= currentTime) {
      return end >= Math.min(duration, currentTime + BUFFER_RESERVE_SECONDS);
    }
  }

  return false;
}

/** Запись этого ключа сейчас в плеере */
function checkIsCurrentTrack(track: Track): boolean {
  return state.track?.key === track.key;
}

/**
 * Что играть: файл с устройства или адрес с токеном
 *
 * Сохранённая запись играет и без сети, токен ей не нужен
 */
async function getSource({ file }: Track): Promise<string | Blob> {
  if ('url' in file) {
    return file.url;
  }

  const cached = await readCachedAudio(pb.files.getURL(file.record, file.name));

  if (cached) {
    return cached;
  }

  const token = await pb.files.getToken();
  const url = pb.files.getURL(file.record, file.name, { token });

  return getAudioUrl(url);
}

/** Отдать запись элементу audio */
function setSource(element: HTMLAudioElement, source: string | Blob): void {
  releaseDeviceUrl();

  if (source instanceof Blob) {
    deviceUrl = URL.createObjectURL(source);
  }

  element.src = deviceUrl ?? String(source);
}

/** Убрать запись из элемента audio: он замолкает, и запустить её снова уже нельзя */
function clearSource(element: HTMLAudioElement): void {
  element.pause();
  element.removeAttribute('src');
  element.load();
  releaseDeviceUrl();
}

/** Элемент audio плеера; при первом обращении создаётся и подписывается на события */
function getAudioElement(): HTMLAudioElement {
  if (audioElement) {
    return audioElement;
  }

  const element = new Audio();
  element.preload = 'metadata';
  element.volume = state.volume;
  element.muted = state.isMuted;
  element.loop = state.isRepeat;
  const onDurationChange = (): void => {
    setState({ duration: element.duration });
  };
  element.addEventListener('loadedmetadata', onDurationChange);
  element.addEventListener('durationchange', onDurationChange);
  element.addEventListener('timeupdate', () =>
    setState({ current: element.currentTime })
  );
  element.addEventListener('play', () => {
    setState({ isPlaying: true, isFailed: false });
    setMediaState('playing');
  });
  element.addEventListener('pause', () => {
    setState({ isPlaying: false });
    setMediaState('paused');
  });
  element.addEventListener('ended', () => setState({ isPlaying: false }));
  element.addEventListener('seeked', updatePositionState);
  element.addEventListener('loadeddata', () => {
    // файл снова читается - следующая ошибка токена тоже лечится новым токеном
    wasRetried = false;
    updatePositionState();
  });
  element.addEventListener('error', () => void recoverPlayback());
  audioElement = element;

  return element;
}

/** Ошибка чтения: один раз пробуем с новым токеном с того же места */
async function recoverPlayback(): Promise<void> {
  const { track } = state;
  const element = audioElement;
  const hasSource = Boolean(element?.getAttribute('src'));

  if (!track || !element || !hasSource) {
    return;
  }

  if (wasRetried) {
    markStopped();

    return;
  }

  wasRetried = true;
  const resumeAt = state.current;
  try {
    const source = await getSource(track);

    if (!checkIsCurrentTrack(track)) {
      return;
    }

    setSource(element, source);
    element.currentTime = resumeAt;
    await element.play();
  } catch {
    markStopped();
  }
}

/** Прочитать теги MP3 и показать их системе */
async function readTags(track: Track, src: string): Promise<void> {
  const found = await fetchId3(src);

  if (!checkIsCurrentTrack(track) || !found) {
    return;
  }

  if (found.picture) {
    const pictureBlob = new Blob([new Uint8Array(found.picture.data)], {
      type: found.picture.mime,
    });
    artworkUrl = URL.createObjectURL(pictureBlob);
  }

  const meta: AudioMeta = {
    title: found.title,
    artist: found.artist,
    album: found.album,
    artwork: artworkUrl ?? undefined,
  };
  setState({ meta });
  announceTrack(track, meta);
}

/** Включить запись; та же запись - продолжить */
export async function playTrack(track: Track): Promise<void> {
  const element = getAudioElement();
  const isSameLoaded =
    checkIsCurrentTrack(track) && Boolean(element.getAttribute('src'));

  if (isSameLoaded) {
    await element.play().catch(markFailed);

    return;
  }

  const isLocal = 'url' in track.file;
  releaseArtwork();
  wasRetried = false;
  // прежнюю запись больше не сохраняем на устройство
  stopKeepingAudio();
  // пока новая запись открывается, нажатие на "Слушать" включило бы на мгновение прежнюю
  clearSource(element);
  setState({
    track,
    current: 0,
    duration: 0,
    isFailed: false,
    meta: track.meta,
    saved: isLocal ? 1 : 0,
  });
  try {
    const source = await getSource(track);

    // пока брали токен, могли включить другую запись
    if (!checkIsCurrentTrack(track)) {
      return;
    }

    setSource(element, source);
    announceTrack(track, track.meta);
    await element.play();

    if (isLocal || source instanceof Blob) {
      setState({ saved: 1 });
    } else {
      void keepAudio(source, {
        checkCanDownload: checkHasReserve,
        onProgress: (saved) => {
          if (checkIsCurrentTrack(track)) {
            setState({ saved });
          }
        },
      });
    }

    const shouldReadTags = track.shouldReadTags && MP3_RE.test(track.name);

    if (shouldReadTags) {
      void readTags(track, element.src);
    }
  } catch {
    markStopped();
  }
}

/**
 * Громкость меняется в самом приложении
 *
 * На iPhone и iPad браузер этого не позволяет - там громкость только кнопками устройства
 * (canSetVolume() = false)
 */
export function setVolume(volume: number, muted = false): void {
  const clamped = clampVolume(volume);
  const element = getAudioElement();
  element.volume = clamped;
  element.muted = muted;
  setState({ volume: clamped, isMuted: muted });
  try {
    localStorage.setItem(
      VOLUME_KEY,
      JSON.stringify({ volume: clamped, muted })
    );
  } catch (error) {
    // без хранилища громкость просто не запомнится
    console.error(error);
  }
}

/** Меняется ли громкость в приложении; null - ещё не проверяли */
let isVolumeSupported: boolean | null = null;

/** Меняется ли громкость в приложении (на iPhone и iPad - нет) */
export function checkIsVolumeAdjustable(): boolean {
  if (isVolumeSupported === null) {
    const probe = new Audio();
    probe.volume = PROBE_VOLUME;
    isVolumeSupported = probe.volume === PROBE_VOLUME;
  }

  return isVolumeSupported;
}

/** Включить или выключить повтор текущей записи */
export function toggleRepeat(): void {
  const element = getAudioElement();
  const isRepeat = !state.isRepeat;
  element.loop = isRepeat;
  setState({ isRepeat });
}

/** Пауза или продолжение */
export function togglePlay(): void {
  const element = audioElement;

  // нет src - запись ещё открывается и заиграет сама
  if (!element?.getAttribute('src')) {
    return;
  }

  if (!element.paused) {
    element.pause();

    return;
  }

  void element.play().catch(markFailed);
}

/** Поставить на паузу, если играет */
export function pausePlayer(): void {
  audioElement?.pause();
}

/** Перемотать на seconds секунд от начала */
export function seekTo(seconds: number): void {
  const element = audioElement;

  if (!element) {
    return;
  }

  const maxSeconds = element.duration || seconds;
  element.currentTime = Math.max(0, Math.min(maxSeconds, seconds));
  setState({ current: element.currentTime });
}

/** Остановить и убрать запись из плеера */
export function stopPlayer(): void {
  stopKeepingAudio();
  const element = audioElement;

  if (element) {
    element.loop = false;
    clearSource(element);
  }

  releaseArtwork();
  setState(IDLE_STATE);

  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = null;
  }
}

/** Остановить, если в плеере запись с этим ключом */
export function stopTrack(key: string): void {
  if (state.track?.key === key) {
    stopPlayer();
  }
}

/** Обложка для системы: своя из тегов - как есть, с сервера - с размером */
function getArtwork(meta: AudioMeta | undefined): MediaImage[] {
  const artwork = meta?.artwork;

  if (!artwork) {
    return [];
  }

  if (artwork.startsWith('blob:')) {
    return [{ src: artwork }];
  }

  return [{ src: artwork, sizes: ARTWORK_SIZE }];
}

/** Показать запись системе и подключить кнопки управления */
function announceTrack(track: Track, meta: AudioMeta | undefined): void {
  if (!('mediaSession' in navigator)) {
    return;
  }

  const { mediaSession } = navigator;
  try {
    mediaSession.metadata = new MediaMetadata({
      title: meta?.title || getBaseName(track.name),
      artist: meta?.artist ?? '',
      album: meta?.album ?? '',
      artwork: getArtwork(meta),
    });
    mediaSession.setActionHandler('play', togglePlay);
    mediaSession.setActionHandler('pause', togglePlay);
    mediaSession.setActionHandler('stop', stopPlayer);
    mediaSession.setActionHandler('seekbackward', (details) => {
      seekTo(state.current - (details.seekOffset ?? SEEK_STEP_SECONDS));
    });
    mediaSession.setActionHandler('seekforward', (details) => {
      seekTo(state.current + (details.seekOffset ?? SEEK_STEP_SECONDS));
    });
    mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) {
        seekTo(details.seekTime);
      }
    });
  } catch (error) {
    // старые браузеры знают не все действия - без них просто нет кнопок в системе
    console.error(error);
  }
}

/** Сообщить системе, играет ли запись */
function setMediaState(playbackState: MediaSessionPlaybackState): void {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = playbackState;
  }

  updatePositionState();
}

/** Сообщить системе место в записи */
function updatePositionState(): void {
  const element = audioElement;
  const hasMediaSession = 'mediaSession' in navigator;

  if (!element || !hasMediaSession || !Number.isFinite(element.duration)) {
    return;
  }

  try {
    navigator.mediaSession.setPositionState({
      duration: element.duration,
      position: Math.min(element.currentTime, element.duration),
      playbackRate: element.playbackRate,
    });
  } catch (error) {
    // позиция вне длительности на мгновение после перемотки - пропускаем
    console.error(error);
  }
}

/** Время записи: "3:07" */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }

  const minutes = Math.floor(seconds / SECONDS_IN_MINUTE);
  const restSeconds = Math.floor(seconds % SECONDS_IN_MINUTE);

  return `${minutes}:${String(restSeconds).padStart(2, '0')}`;
}

// выход из приложения останавливает запись
pb.authStore.onChange(() => {
  if (!pb.authStore.token && state.track) {
    stopPlayer();
  }
});

// Отозванное вложение не продолжает играть из памяти браузера.
if (typeof window !== 'undefined') {
  window.addEventListener(NOTE_ACCESS_EVENT, (event) => {
    const track = state.track;
    const record =
      track && 'record' in track.file ? track.file.record : undefined;
    const collection = record?.collectionId;
    const isNote = collection === NOTES_COLLECTION_ID || collection === 'notes';
    const ids: string[] = event instanceof CustomEvent ? event.detail : [];

    if (record && isNote && !ids.includes(record.id)) {
      stopPlayer();
    }
  });
}
