import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useAccess } from '@/entities/project';
import { GROUP_ROWS } from '@/shared/constants';
import { useMe } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import { useLocation } from '@tanstack/react-router';
import type { NoteListProps } from '../types/notes-feed';
import { NoteItem } from './note-item';
import { PendingItem } from './pending-item';

/** Якорь заметки в адресе; его же ставит сервер (pocketbase/pb_hooks/lib/push.js) */
function getNoteAnchor(noteId: string): string {
  return `note-${noteId}`;
}

/**
 * Список заметок: сначала ждущие отправки, потом отправленные
 *
 * Права и текущий пользователь - один раз на весь список, а не в каждой заметке: в разделе
 * "Все заметки" их сотни
 */
export function NoteList({
  projectId,
  notes,
  pending = [],
  showOrigin = false,
}: NoteListProps): ReactNode {
  const access = useAccess(projectId);
  const me = useMe();
  const meId = me?.id;
  const isEmpty = notes.length === 0 && pending.length === 0;
  // уведомление открывает страницу на своей заметке: #note-id
  const hash = useLocation({ select: (location) => location.hash });
  const isLinkedLoaded = notes.some((note) => getNoteAnchor(note.id) === hash);

  useEffect(() => {
    if (isLinkedLoaded) {
      document.getElementById(hash)?.scrollIntoView({ block: 'center' });
    }
  }, [hash, isLinkedLoaded]);

  if (isEmpty) {
    return null;
  }

  return (
    <ul className={GROUP_ROWS}>
      {pending.map((pendingNote) => (
        <li key={pendingNote.id} className="animate-enter">
          <PendingItem note={pendingNote} />
        </li>
      ))}
      {notes.map((note) => (
        <li
          key={note.id}
          id={getNoteAnchor(note.id)}
          className={cn('animate-enter', {
            'bg-groove/50': getNoteAnchor(note.id) === hash,
          })}
        >
          <NoteItem
            note={note}
            showOrigin={showOrigin}
            access={access}
            meId={meId}
          />
        </li>
      ))}
    </ul>
  );
}
