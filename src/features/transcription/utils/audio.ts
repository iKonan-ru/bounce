import { delay } from '@/shared/utils';
import { SAMPLE_RATE } from '../constants/speech-engine';
import { DURATION_TIMEOUT_MS } from '../constants/transcription';

/** Длительность записи в секундах по её заголовкам; неизвестна - 0 */
export async function getDuration(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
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
  URL.revokeObjectURL(url);

  return duration;
}

/** Звук записи для модели: 16 кГц, один канал */
export async function decodeVoice(
  file: File
): Promise<Float32Array<ArrayBuffer>> {
  // decodeAudioData сам приводит звук к частоте контекста
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await file.arrayBuffer());
  const samples = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
    for (const [index, value] of audio.getChannelData(channel).entries()) {
      samples[index] = (samples[index] ?? 0) + value / audio.numberOfChannels;
    }
  }

  return samples;
}
