import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { getFullDayLabel } from '@/entities/event';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui';
import type { DayDialogProps } from '../types/calendar';
import { DayItems } from './day-items';

/** День на широком экране: все его записи и новое событие */
export function DayDialog({
  day,
  canWork,
  onCreate,
  onClose,
  ...items
}: DayDialogProps): ReactNode {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-8">{getFullDayLabel(day)}</DialogTitle>
        </DialogHeader>
        <DayItems {...items} />
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
          {canWork && (
            <Button onClick={() => onCreate(day)}>
              <Plus data-icon="inline-start" />
              Новое событие
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
