import { getAudioUrl, readCachedAudio } from '@/shared/api';
import { delay } from '@/shared/utils';
import { SAMPLE_RATE } from '../constants/speech-engine';
import { DURATION_TIMEOUT_MS } from '../constants/transcription';
import type { VoiceSource } from '../types/transcription';

/** Длительность записи в секундах по её заголовкам; неизвестна - 0 */
export async function getDuration(source: VoiceSource | Blob): Promise<number> {
  const isRemote = typeof source === 'string';
  const url = isRemote
    ? await getAudioUrl(source)
    : URL.createObjectURL(source);
  const audio = new Audio();
  audio.preload = 'metadata';
  const loaded = new Promise<number>((resolve) => {
    audio.addEventListener('loadedmetadata', () => {
      resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
    });
    audio.addEventListener('error', () => {
      resolve(0);
    });
  });
  audio.src = url;
  const duration = await Promise.race([
    loaded,
    delay(DURATION_TIMEOUT_MS).then(() => 0),
  ]);
  audio.removeAttribute('src');
  audio.load();

  if (!isRemote) {
    URL.revokeObjectURL(url);
  }

  return duration;
}

/** Файл записи: с устройства, а если его там нет - с сервера */
export async function readVoice(
  source: VoiceSource,
  signal: AbortSignal
): Promise<Blob> {
  if (typeof source !== 'string') {
    return source;
  }

  const saved = await readCachedAudio(source);

  if (saved) {
    return saved;
  }

  // no-store: копия закрытого файла в HTTP-кэше браузера не нужна
  const response = await fetch(await getAudioUrl(source), {
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`запись не скачалась: ${response.status}`);
  }

  return response.blob();
}

/** Звук записи для модели: 16 кГц, один канал */
export async function decodeVoice(
  voice: Blob
): Promise<Float32Array<ArrayBuffer>> {
  // decodeAudioData сам приводит звук к частоте контекста
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await voice.arrayBuffer());
  const samples = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
    for (const [index, value] of audio.getChannelData(channel).entries()) {
      samples[index] = (samples[index] ?? 0) + value / audio.numberOfChannels;
    }
  }

  return samples;
}
