import type { NoteScope, SendVerdict } from '@/shared/types';
import type { NoteSharing } from './visibility';

/** Заметка в очереди на отправку */
export interface PendingNote extends Partial<NoteSharing> {
  /** Он же id записи на сервере: повтор после потерянного ответа не создаёт вторую заметку */
  id: string;
  scope: NoteScope;
  author: string;
  text: string;
  images: File[];
  audio: File[];
  /** В заметках, вставших в очередь до появления документов, поля нет */
  documents?: File[];
  created: string;
  /** Сервер отказал (не сеть): заметка ждёт, пока её не удалят. Имя поля хранится на устройствах */
  rejected?: boolean;
  /** Причина отказа словами сервера, если она понятна человеку */
  reason?: string;
}

/** Новая заметка для очереди */
export interface QueuedNote extends Omit<PendingNote, 'id' | 'created'> {
  /** Id, с которым заметку уже пробовали отправить (если пробовали) */
  id?: string;
}

/** Итог отправки одной заметки */
export interface PendingResult {
  verdict: SendVerdict;
  /** Причина отказа; нет понятной - пусто */
  reason?: string;
}

/** Итог прохода по очереди */
export interface FlushResult {
  sentCount: number;
  shouldRetry: boolean;
}
