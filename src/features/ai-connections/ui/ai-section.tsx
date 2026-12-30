import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { getErrorText, queryKeys } from '@/shared/api';
import { GROUP_ROWS } from '@/shared/constants';
import { Button, Section } from '@/shared/ui';
import { getDateLabel } from '@/shared/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { aiConnectionsQuery, disconnectAi } from '../api/ai-connections';
import type { ConnectionRowProps } from '../types/ai-connections';
import { ConnectDialog } from './connect-dialog';

/** Подключения ИИ: какие приложения читают проекты и как их отключить */
export function AiSection(): ReactNode {
  const queryClient = useQueryClient();
  const connections = useQuery(aiConnectionsQuery);
  const disconnect = useMutation({
    mutationFn: disconnectAi,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.aiConnections }),
    onError: (error) => toast.error(getErrorText(error, 'Не отключено')),
  });
  const items = connections.data ?? [];

  return (
    <Section title="Подключения ИИ" action={<ConnectDialog />}>
      <div className={GROUP_ROWS}>
        {items.map((connection) => (
          <ConnectionRow
            key={connection.id}
            connection={connection}
            isBusy={disconnect.isPending}
            onDisconnect={disconnect.mutate}
          />
        ))}
        {items.length === 0 && (
          <p className="px-4 py-3 text-sm text-dim">
            ChatGPT, Claude и другие смогут отвечать по вашим проектам. Изменить
            ничего не смогут, личные заметки не увидят.
          </p>
        )}
      </div>
    </Section>
  );
}

/** Подключение: название, когда им пользовались, и кнопка отключения */
function ConnectionRow({
  connection,
  isBusy,
  onDisconnect,
}: ConnectionRowProps): ReactNode {
  const usage = connection.last_used_at
    ? `Последнее обращение ${getDateLabel(connection.last_used_at)}`
    : `Подключено ${getDateLabel(connection.created)}`;

  const onDisconnectClick = (): void => {
    onDisconnect(connection.id);
  };

  return (
    <div className="flex min-h-12 items-center gap-3 px-4 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate">{connection.name}</p>
        <p className="text-xs text-dim">{usage}</p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="-mr-2 text-dim"
        aria-label={`Отключить: ${connection.name}`}
        disabled={isBusy}
        onClick={onDisconnectClick}
      >
        Отключить
      </Button>
    </div>
  );
}
