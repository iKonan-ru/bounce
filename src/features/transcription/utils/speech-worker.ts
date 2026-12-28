// Поток распознавания: расшифровка занимает процессор целиком, а страница должна отвечать.
import type { SpeechJob, SpeechMessage } from '../types/transcription';
import { recognizeSpeech } from './speech-engine';

/** Ответить странице */
function send(message: SpeechMessage): void {
  self.postMessage(message);
}

self.addEventListener('message', ({ data }: MessageEvent<SpeechJob>) => {
  try {
    const text = recognizeSpeech(data, (fraction) => {
      send({ type: 'progress', fraction });
    });
    send({ type: 'done', text });
  } catch (error) {
    send({ type: 'error', message: String(error) });
  }
});
