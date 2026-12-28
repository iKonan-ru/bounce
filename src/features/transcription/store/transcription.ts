// Одновременно идёт одна расшифровка: каждая занимает около 100 МБ памяти и процессор целиком.
import { setIsTranscribing } from '@/shared/utils';

/** Расшифровка, которая идёт сейчас, где бы её ни запустили */
let current: AbortController | null = null;

/** Кому сообщить о начале и конце */
const listeners = new Set<() => void>();

/** Готовые тексты отправленных записей: живут до перезагрузки приложения, на устройстве не хранятся */
const transcripts = new Map<string, string>();

/** Отметить начало расшифровки, null - конец */
export function setCurrent(controller: AbortController | null): void {
  current = controller;
  setIsTranscribing(controller !== null);
  for (const listener of listeners) {
    listener();
  }
}

/** Расшифровка, которая идёт сейчас */
export function getCurrent(): AbortController | null {
  return current;
}

/** Подписка на начало и конец расшифровки */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Запомнить текст записи */
export function saveTranscript(key: string, text: string): void {
  transcripts.set(key, text);
}

/** Текст записи, если её уже расшифровали */
export function getTranscript(key: string): string | undefined {
  return transcripts.get(key);
}
