import type { ReactNode } from 'react';
import { approveAiRequest } from '@/features/ai-connections';
import { getErrorText } from '@/shared/api';
import { Button } from '@/shared/ui';
import { useMutation } from '@tanstack/react-query';
import type { ApprovePanelProps } from '../types/connect';

/** Что увидит приложение ИИ и решение человека; после него - обратно в приложение */
export function ApprovePanel({
  request,
  client,
  me,
}: ApprovePanelProps): ReactNode {
  const approve = useMutation({
    mutationFn: () => approveAiRequest(request),
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });
  // после разрешения страница ещё видна, пока открывается приложение
  const isBusy = approve.isPending || approve.isSuccess;
  const error =
    approve.isError &&
    getErrorText(approve.error, 'Сервер не отвечает. Проверьте соединение.');

  const onApproveClick = (): void => {
    approve.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      <p>
        Сможет читать песни, видео, задачи, дела, календарь и общие заметки, в
        том числе написанные другими участниками, и открывать их файлы: обложки,
        треки, картинки и документы.
      </p>
      <p>
        Не сможет ничего изменить и не увидит личные заметки и заметки для
        выбранных людей.
      </p>
      <p className="text-sm text-dim">
        Вы вошли как {me.name} (@{me.username}). Отключить можно в профиле.
      </p>
      {error && <p className="text-sm text-led-red">{error}</p>}
      <Button size="lg" disabled={isBusy} onClick={onApproveClick}>
        Разрешить
      </Button>
      {isBusy ? null : (
        <Button asChild variant="ghost">
          <a href={client.deny_url}>Не разрешать</a>
        </Button>
      )}
    </div>
  );
}
