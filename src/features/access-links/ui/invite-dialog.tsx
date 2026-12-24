import type { ReactNode } from 'react';
import { MEMBER_ROLE_OPTIONS, UploadToggle } from '@/entities/project';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  MenuSelect,
} from '@/shared/ui';
import { NAME_MAX_LENGTH } from '../constants/access-links';
import { useInviteForm } from '../hooks/use-invite-form';
import type { InviteDialogProps, InviteFormProps } from '../types/access-links';
import { LinkShare } from './link-share';

/** Окно приглашения в проект */
export function InviteDialog({
  projectId,
  isOpen,
  onOpenChange,
}: InviteDialogProps): ReactNode {
  const onClose = (): void => {
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        {isOpen && <InviteForm projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

/** Имя и доступ, а после создания - готовая ссылка */
function InviteForm({ projectId, onClose }: InviteFormProps): ReactNode {
  const form = useInviteForm(projectId);

  if (form.url) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug break-words">
            Приглашение: {form.name.trim()}
          </DialogTitle>
        </DialogHeader>
        <LinkShare url={form.url} />
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            Готово
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={form.onFormSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Пригласить в проект</DialogTitle>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-name">Имя</Label>
        <Input
          id="invite-name"
          required
          autoFocus
          autoComplete="off"
          maxLength={NAME_MAX_LENGTH}
          value={form.name}
          onChange={form.onNameChange}
        />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm font-medium">Доступ</span>
          <MenuSelect
            label="Доступ"
            value={form.role}
            options={MEMBER_ROLE_OPTIONS}
            onChange={form.onRoleChange}
          />
        </div>
        {form.hasUploadChoice && (
          <UploadToggle
            checked={form.canUpload}
            onCheckedChange={form.onUploadChange}
          />
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" disabled={form.isSubmitDisabled}>
          Создать ссылку
        </Button>
      </DialogFooter>
    </form>
  );
}
