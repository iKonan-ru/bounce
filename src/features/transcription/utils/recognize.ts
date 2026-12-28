import type { SpeechJob, SpeechMessage } from '../types/transcription';

/**
 * Расшифровать запись в отдельном потоке
 *
 * Поток каждый раз новый и закрывается в конце: иначе модель держала бы около 100 МБ памяти телефона
 */
export function recognize(
  job: SpeechJob,
  signal: AbortSignal,
  onProgress: (fraction: number) => void
): Promise<string> {
  signal.throwIfAborted();
  const worker = new Worker(new URL('./speech-worker.ts', import.meta.url), {
    type: 'module',
  });

  return new Promise<string>((resolve, reject) => {
    signal.addEventListener('abort', () => {
      reject(new DOMException('отменено', 'AbortError'));
    });
    worker.addEventListener('error', (event) => {
      reject(new Error(event.message || 'поток распознавания не запустился'));
    });
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<SpeechMessage>) => {
        if (data.type === 'progress') {
          onProgress(data.fraction);
        }

        if (data.type === 'done') {
          resolve(data.text);
        }

        if (data.type === 'error') {
          reject(new Error(data.message));
        }
      }
    );
    worker.postMessage(job, [...Object.values(job.files), job.samples.buffer]);
  }).finally(() => {
    worker.terminate();
  });
}

/** Браузер умеет расшифровывать: хранит модель, распаковывает её и считает в отдельном потоке */
export function checkCanTranscribe(): boolean {
  return [
    'caches',
    'Worker',
    'WebAssembly',
    'DecompressionStream',
    'OfflineAudioContext',
  ].every((name) => name in window);
}
