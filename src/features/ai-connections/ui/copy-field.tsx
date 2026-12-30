import { Copy } from 'lucide-react';
import type { FocusEvent, ReactNode } from 'react';
import { useId } from 'react';
import { toast } from 'sonner';
import { Button, Input, Label } from '@/shared/ui';
import { copyText } from '@/shared/utils';
import type { CopyFieldProps } from '../types/ai-connections';

/** Готовое значение, которое нужно перенести в другое приложение */
export function CopyField({
  label,
  value,
  copiedText,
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

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          readOnly
          value={value}
          onFocus={onValueFocus}
          className="min-w-0 flex-1 text-ellipsis"
        />
        <Button type="button" variant="secondary" onClick={onCopyClick}>
          <Copy data-icon="inline-start" />
          Скопировать
        </Button>
      </div>
    </div>
  );
}
