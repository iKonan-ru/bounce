import { Copy, Share2 } from 'lucide-react';
import type { FocusEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import { Button, Input } from '@/shared/ui';
import { copyText } from '@/shared/utils';
import type { LinkShareProps } from '../types/access-links';

/** Готовая одноразовая ссылка: скопировать или отправить */
export function LinkShare({ url }: LinkShareProps): ReactNode {
  const canShare = typeof navigator.share === 'function';

  const onCopyClick = async (): Promise<void> => {
    if (await copyText(url)) {
      toast.success('Ссылка скопирована');

      return;
    }

    toast.error('Не удалось скопировать');
  };
  const onShareClick = (): void => {
    // закрытое без выбора меню отправки - тоже отказ, сообщать о нём нечего
    navigator.share({ url }).catch(() => undefined);
  };
  const onUrlFocus = (event: FocusEvent<HTMLInputElement>): void => {
    event.target.select();
  };

  return (
    <div className="flex flex-col gap-3">
      <Input
        readOnly
        value={url}
        aria-label="Ссылка"
        onFocus={onUrlFocus}
        className="text-ellipsis"
      />
      <div className="flex gap-2">
        <Button type="button" className="flex-1" onClick={onCopyClick}>
          <Copy data-icon="inline-start" />
          Скопировать
        </Button>
        {canShare && (
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={onShareClick}
          >
            <Share2 data-icon="inline-start" />
            Отправить
          </Button>
        )}
      </div>
      <p className="text-sm text-dim">
        Действует 7 дней и срабатывает один раз. Сохраните её сейчас: после
        закрытия окна ссылку не показать снова.
      </p>
    </div>
  );
}
