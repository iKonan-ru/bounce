import { Pencil, Repeat, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { getOccurrenceLabel, getRepeatLabel } from '@/entities/event';
import { AvatarStack } from '@/entities/project';
import { Markup } from '@/features/markup';
import { GROUP_ROWS } from '@/shared/constants';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PropRow,
  Switch,
} from '@/shared/ui';
import { useEventDialog } from '../hooks/use-event-dialog';
import type { EventDialogProps } from '../types/calendar';
import { ScopeDialog } from './scope-dialog';
import { UnreachableNote } from './unreachable-note';

/** Событие целиком: когда, повтор, подробности и участники */
export function EventDialog(props: EventDialogProps): ReactNode {
  const { projectId, occurrence, canWork, onEdit, onClose } = props;
  const { event } = occurrence;
  const state = useEventDialog(props);
  const repeatLabel = getRepeatLabel(event);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className="sm:max-w-md"
        // иначе пробел сразу выключил бы "Напоминать мне"
        onOpenAutoFocus={(focusEvent) => {
          focusEvent.preventDefault();
          (focusEvent.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-lg leading-snug break-words">
            {event.title}
          </DialogTitle>
          <p className="text-base">{getOccurrenceLabel(occurrence)}</p>
          {repeatLabel && (
            <p className="flex items-center gap-1.5 text-dim">
              <Repeat className="size-3.5 shrink-0" />
              {repeatLabel}
            </p>
          )}
        </DialogHeader>
        {event.text && <Markup text={event.text} className="text-base" />}
        <div className={GROUP_ROWS}>
          <PropRow label="Участники" className="py-2">
            <span className="flex min-w-0 items-center gap-2">
              <AvatarStack users={state.participants} />
              <span className="min-w-0 break-words">
                {state.participantsLabel}
              </span>
            </span>
          </PropRow>
          <PropRow label="Напоминания" className="py-2">
            <span className="min-w-0 text-right">{state.remindersLabel}</span>
          </PropRow>
          {state.canMute && (
            <PropRow label="Напоминать мне">
              <Switch
                aria-label="Напоминать мне"
                checked={state.isReminded}
                disabled={state.isMuting}
                onCheckedChange={state.onRemindedChange}
              />
            </PropRow>
          )}
        </div>
        {canWork && state.hasReminders && (
          <UnreachableNote
            projectId={projectId}
            isEveryone={event.everyone}
            participants={event.participants}
          />
        )}
        {/* на телефоне без значков: три кнопки помещаются в строку */}
        <DialogFooter className="flex-row justify-end max-sm:gap-1 max-sm:[&_button]:px-2.5 max-sm:[&_svg]:hidden">
          {canWork && (
            <>
              <Button
                variant="ghost"
                className="mr-auto text-led-red hover:bg-led-red/10 hover:text-led-red"
                onClick={state.onDeleteClick}
              >
                <Trash2 data-icon="inline-start" />
                Удалить
              </Button>
              <Button variant="secondary" onClick={() => onEdit(occurrence)}>
                <Pencil data-icon="inline-start" />
                Изменить
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
        </DialogFooter>
        {event.repeat ? (
          state.isConfirming && (
            <ScopeDialog
              title="Удалить повторяющееся событие"
              day={occurrence.day}
              isBusy={state.isDeleting}
              onSelect={state.onScopeSelect}
              onClose={() => state.setIsConfirming(false)}
            />
          )
        ) : (
          <ConfirmDialog
            open={state.isConfirming}
            onOpenChange={state.setIsConfirming}
            title={`Удалить "${event.title}"?`}
            confirmLabel="Удалить"
            isBusy={state.isDeleting}
            onConfirm={state.onDeleteConfirm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
