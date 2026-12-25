// Записанные, но не отправленные голосовые заметки: переписать их заново нельзя, поэтому, как и
// недописанный текст, они переживают уход со страницы, обновление и закрытие приложения.
//
// Ключ - тот же, что у текста: место и автор. Явный выход стирает все, вход другого человека - чужие.
import { clear, createStore, del, get, keys, set } from 'idb-keyval';
import { NOTE_DRAFT_PREFIX } from '@/shared/constants';

/** Хранилище записей в IndexedDB */
const store = createStore('bounce-voice-drafts', 'files');

/** Неотправленные голосовые заметки этого места */
export async function readVoiceDraft(key: string): Promise<File[]> {
  return (await get<File[]>(key, store)) ?? [];
}

/** Запомнить голосовые заметки; пустой список - забыть */
export async function writeVoiceDraft(
  key: string,
  files: File[]
): Promise<void> {
  if (files.length === 0) {
    await del(key, store);

    return;
  }

  await set(key, files, store);
}

/** Явный выход: записей на устройстве не остаётся */
export async function clearVoiceDrafts(): Promise<void> {
  await clear(store);
}

/** Вошёл другой человек: записи прежнего стираются, свои остаются */
export async function dropForeignVoiceDrafts(userId: string): Promise<void> {
  const ownPrefix = `${NOTE_DRAFT_PREFIX}${userId}.`;
  for (const key of await keys<string>(store)) {
    if (!key.startsWith(ownPrefix)) {
      await del(key, store);
    }
  }
}
