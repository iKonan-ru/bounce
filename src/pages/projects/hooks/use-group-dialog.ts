import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { GroupDialogProps, UseGroupDialogResult } from '../types/layout';

/** Название группы в окне */
export function useGroupDialog({
  target,
  onSubmit,
  onClose,
}: GroupDialogProps): UseGroupDialogResult {
  const [name, setName] = useState(target.name);
  const trimmedName = name.trim();
  const isSubmitDisabled = trimmedName === '';
  const onNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setName(event.target.value);
  };
  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();

    if (!isSubmitDisabled) {
      onSubmit(trimmedName);
    }
  };
  const onOpenChange = (isOpen: boolean): void => {
    if (!isOpen) {
      onClose();
    }
  };

  return { name, isSubmitDisabled, onNameChange, onFormSubmit, onOpenChange };
}
