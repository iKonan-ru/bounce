import type { ReactNode } from 'react';
import type { ConfirmDialogProps } from '../types/confirm-dialog';
import { Button } from './kit/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './kit/dialog';

/** Подтверждение необратимого или долгого действия; кнопка называет само действие */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  isDestructive = true,
  isBusy = false,
  isConfirmDisabled = false,
  onConfirm,
  children,
}: ConfirmDialogProps): ReactNode {
  const onCancelClick = (): void => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="secondary" disabled={isBusy} onClick={onCancelClick}>
            Отмена
          </Button>
          <Button
            variant={isDestructive ? 'destructive' : 'default'}
            disabled={isBusy || isConfirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
