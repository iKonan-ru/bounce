import { BellOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useUnreachable } from '../hooks/use-unreachable';
import type { UnreachableNoteProps } from '../types/reminders';

/** Предупреждение тому, кто ведёт события: до кого напоминание не дойдёт */
export function UnreachableNote(props: UnreachableNoteProps): ReactNode {
  const users = useUnreachable(props);

  if (users.length === 0) {
    return null;
  }

  return (
    <p className="flex gap-2 px-1 text-dim">
      <BellOff className="mt-1 size-4 shrink-0" />
      <span className="min-w-0 break-words">
        Уведомления не включены: {users.map((user) => user.name).join(', ')}.
        Напоминание на телефон не придёт.
      </span>
    </p>
  );
}
