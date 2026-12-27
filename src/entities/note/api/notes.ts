import type PocketBase from 'pocketbase';
import {
  sendRecordForm,
  Collections,
  getCollection,
  sendMentionPushes,
} from '@/shared/api';
import type { NoteScope } from '@/shared/types';
import { getMentionedUsernames } from '@/shared/utils';
import { NOTE_EXPAND } from '../constants/notes';
import { DEFAULT_NOTE_SHARING } from '../constants/visibility';
import type { Note } from '../types/note';
import type { NewNote } from '../types/notes';
import { getOriginalFileName } from '../utils/notes';

/** Создать заметку; onProgress - доля отправленного (0..1), с ним запись уходит через XMLHttpRequest (только браузер) */
export async function createNote(
  client: PocketBase,
  scope: NoteScope,
  author: string,
  input: NewNote,
  onProgress?: (fraction: number) => void
): Promise<Note> {
  const form = new FormData();

  if (input.id) {
    form.set('id', input.id);
  }

  form.set('project', scope.project);

  if (scope.song) {
    form.set('song', scope.song);
  }

  if (scope.stage) {
    form.set('stage', scope.stage);
  }

  if (scope.video) {
    form.set('video', scope.video);
  }

  if (scope.video_stage) {
    form.set('video_stage', scope.video_stage);
  }

  if (scope.other) {
    form.set('other', 'true');
  }

  if (scope.project_task) {
    form.set('project_task', scope.project_task);
  }

  if (scope.other_stage) {
    form.set('other_stage', scope.other_stage);
  }

  form.set('text', input.text.trim());
  form.set(
    'visibility',
    input.visibility ??
      (scope.project ? DEFAULT_NOTE_SHARING.visibility : 'private')
  );
  form.set('recipients', JSON.stringify(input.recipients ?? []));
  form.set('author', author);
  const audio = input.audio ?? [];
  for (const file of audio) {
    form.append('audio', file);
  }

  // имена как у человека на диске: сервер оставляет в именах файлов только латиницу
  if (audio.length > 0) {
    form.set('audio_names', JSON.stringify(audio.map(getOriginalFileName)));
  }

  for (const file of input.images ?? []) {
    form.append('images', file);
  }
  const documents = input.documents ?? [];
  for (const file of documents) {
    form.append('files', file);
  }

  if (documents.length > 0) {
    form.set(
      'file_info',
      JSON.stringify(documents.map(({ name, size }) => ({ name, size })))
    );
  }

  const canTrackProgress = onProgress && typeof XMLHttpRequest !== 'undefined';

  const note = canTrackProgress
    ? await sendRecordForm<Note>(Collections.Notes, form, {
        expand: NOTE_EXPAND,
        onProgress,
      })
    : await getCollection(client, Collections.Notes).create<Note>(form, {
        expand: NOTE_EXPAND,
      });

  if (getMentionedUsernames(note.text).length > 0) {
    sendMentionPushes(client);
  }

  return note;
}
