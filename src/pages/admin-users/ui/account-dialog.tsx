import { useId } from 'react';
import type { ReactNode } from 'react';
import { ConfirmDialog, Label, Loading, MenuSelect, Switch } from '@/shared/ui';
import { DELETE_PROJECT } from '../constants/account-dialog';
import { useAccountDialog } from '../hooks/use-account-dialog';
import type {
  AccountDialogProps,
  AccountProjectProps,
} from '../types/account-dialog';

/** Блокировка или удаление учётной записи: что произойдёт и кому отдать проекты */
export function AccountDialog({
  user,
  isRemoval,
  onClose,
}: AccountDialogProps): ReactNode {
  const notesSwitchId = useId();
  const {
    title,
    description,
    confirmLabel,
    projects,
    refusal,
    isLoading,
    isBusy,
    isConfirmDisabled,
    shouldDeleteNotes,
    onNotesChange,
    onProjectChange,
    onOpenChange,
    onConfirm,
  } = useAccountDialog(user, isRemoval, onClose);
  const hasNotesChoice = isRemoval && !refusal;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      isBusy={isBusy}
      isConfirmDisabled={isConfirmDisabled}
      onConfirm={onConfirm}
    >
      {isLoading && <Loading className="h-11 rounded-xl" />}
      {refusal && <p className="text-sm text-led-red">{refusal}</p>}
      {projects.length > 0 && (
        <div className="flex flex-col">
          <p className="text-sm font-medium">Кому передать проекты</p>
          <ul>
            {projects.map((project) => (
              <AccountProject
                key={project.id}
                project={project}
                isBusy={isBusy}
                onChange={onProjectChange}
              />
            ))}
          </ul>
        </div>
      )}
      {hasNotesChoice && (
        <div className="flex min-h-11 items-center justify-between gap-4">
          <Label htmlFor={notesSwitchId} className="flex-1 leading-snug">
            Удалить и заметки, которые видят другие
          </Label>
          <Switch
            id={notesSwitchId}
            checked={shouldDeleteNotes}
            disabled={isBusy}
            onCheckedChange={onNotesChange}
          />
        </div>
      )}
    </ConfirmDialog>
  );
}

/** Проект человека и выбор: кому его передать */
function AccountProject({
  project,
  isBusy,
  onChange,
}: AccountProjectProps): ReactNode {
  const isDeleted = project.value === DELETE_PROJECT;
  const label = `Проект ${project.name}`;
  const onSelect = (value: string): void => {
    onChange(project.id, value);
  };

  return (
    <li className="flex min-h-11 items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="truncate">{project.name}</p>
        {isDeleted && (
          <p className="text-xs text-led-red">Удалится со всем содержимым</p>
        )}
      </div>
      <MenuSelect
        label={label}
        value={project.value}
        options={project.options}
        disabled={isBusy}
        onChange={onSelect}
      />
    </li>
  );
}
