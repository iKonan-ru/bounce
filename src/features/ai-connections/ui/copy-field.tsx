import { Copy } from 'lucide-react';
import type { FocusEvent, ReactNode } from 'react';
import { useId } from 'react';
import { toast } from 'sonner';
import { Button, Input, Label, PasswordInput } from '@/shared/ui';
import { copyText } from '@/shared/utils';
import type { CopyFieldProps } from '../types/ai-connections';

/** Готовое значение, которое нужно перенести в другое приложение */
export function CopyField({
  label,
  value,
  copiedText,
  secretName,
}: CopyFieldProps): ReactNode {
  const id = useId();

  const onCopyClick = async (): Promise<void> => {
    if (await copyText(value)) {
      toast.success(copiedText);

      return;
    }

    toast.error('Не удалось скопировать');
  };
  const onValueFocus = (event: FocusEvent<HTMLInputElement>): void => {
    event.target.select();
  };

  const field = {
    id,
    value,
    readOnly: true,
    autoComplete: 'off',
    onFocus: onValueFocus,
    className: 'text-ellipsis',
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          {secretName ? (
            <PasswordInput {...field} secretName={secretName} />
          ) : (
            <Input {...field} />
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          className="h-11"
          onClick={onCopyClick}
        >
          <Copy data-icon="inline-start" />
          Скопировать
        </Button>
      </div>
    </div>
  );
}
