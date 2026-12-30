import type { ReactNode } from 'react';
import { aiRequestQuery } from '@/features/ai-connections';
import { getErrorText } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { Button, LinkLayout, Loading } from '@/shared/ui';
import { setReturn } from '@/shared/utils';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from '@tanstack/react-router';
import { ApprovePanel } from './approve-panel';

/** Приложение ИИ просит доступ к проектам. Параметры входа - после "#" */
export function ConnectPage(): ReactNode {
  const me = useMe();
  const request = useLocation({ select: (location) => location.hash });
  const client = useQuery(aiRequestQuery(request));

  // сначала вход и обязательная 2FA, потом обратно сюда
  if (!me || me.isTotpMissing) {
    setReturn(window.location.pathname + window.location.hash);

    return <Navigate to={me ? '/setup-2fa' : '/login'} />;
  }

  if (!me.canCreateProjects) {
    return (
      <LinkLayout title="Подключить ИИ нельзя">
        <p className="mb-6 text-sm text-dim">
          Это могут только администратор и те, кому он разрешил создавать
          проекты.
        </p>
        <Button asChild variant="secondary" size="lg">
          <Link to="/">Перейти в Bounce</Link>
        </Button>
      </LinkLayout>
    );
  }

  if (!request || client.isError) {
    return (
      <LinkLayout title="Не удалось подключить">
        <p className="mb-6 text-sm text-dim">
          {getErrorText(
            client.error,
            'Начните подключение в приложении ИИ заново.'
          )}
        </p>
        <Button asChild variant="secondary" size="lg">
          <Link to="/">Перейти в Bounce</Link>
        </Button>
      </LinkLayout>
    );
  }

  if (!client.data) {
    return (
      <LinkLayout title="Подключение ИИ">
        <Loading className="h-40 rounded-xl" />
      </LinkLayout>
    );
  }

  return (
    <LinkLayout title={`${client.data.name} просит доступ к вашим проектам`}>
      <ApprovePanel request={request} client={client.data} me={me} />
    </LinkLayout>
  );
}
