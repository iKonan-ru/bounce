import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@/shared/ui';
import { GROUP_NAME_MAX_LENGTH } from '../constants/layout';
import { useGroupDialog } from '../hooks/use-group-dialog';
import type { GroupDialogProps } from '../types/layout';

/** Окно группы: новая или другое название */
export function GroupDialog(props: GroupDialogProps): ReactNode {
  const { name, isSubmitDisabled, onNameChange, onFormSubmit, onOpenChange } =
    useGroupDialog(props);
  const isRenaming = Boolean(props.target.groupId);
  const title = isRenaming ? 'Название группы' : 'Новая группа';
  const submitLabel = isRenaming ? 'Сохранить' : 'Создать';

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onFormSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="project-group-name">Название</Label>
            <Input
              id="project-group-name"
              autoFocus
              required
              maxLength={GROUP_NAME_MAX_LENGTH}
              value={name}
              onChange={onNameChange}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={props.onClose}>
              Отмена
            </Button>
            <Button type="submit" disabled={isSubmitDisabled}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
