import { useId } from 'react';
import type { ReactNode } from 'react';
import { Label, Switch } from '@/shared/ui';
import type { UploadToggleProps } from '../types/upload-toggle';

/** Право участника загружать картинки и аудио */
export function UploadToggle({
  checked,
  disabled = false,
  onCheckedChange,
}: UploadToggleProps): ReactNode {
  const id = useId();

  return (
    <div className="flex min-h-9 w-full items-center justify-between gap-4">
      <Label htmlFor={id} className="flex-1 font-normal text-dim">
        Загрузка файлов
      </Label>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
