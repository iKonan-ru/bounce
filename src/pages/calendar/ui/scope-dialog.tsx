import type { ReactNode } from 'react';
import { ChangeScope, getDayLabel } from '@/entities/event';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui';
import type { ScopeDialogProps } from '../types/calendar';

/** Какие дни повторяющегося события затронуть; кнопки называют сам день */
export function ScopeDialog({
  title,
  day,
  isOnlyNext = false,
  isBusy,
  onSelect,
  onClose,
}: ScopeDialogProps): ReactNode {
  const dayLabel = getDayLabel(day);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="leading-snug">{title}</DialogTitle>
          <DialogDescription>
            Прошедшие события останутся как были.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col sm:flex-col">
          {!isOnlyNext && (
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={() => onSelect(ChangeScope.One)}
            >
              Только {dayLabel}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => onSelect(ChangeScope.Next)}
          >
            {dayLabel} и все следующие
          </Button>
          <Button variant="ghost" disabled={isBusy} onClick={onClose}>
            Отмена
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
