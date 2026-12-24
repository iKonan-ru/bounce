import type { ReactNode } from 'react';
import { linkQuery } from '@/features/access-links';
import { getErrorText } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { Button, Loading } from '@/shared/ui';
import { setReturn } from '@/shared/utils';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from '@tanstack/react-router';
import { NO_CONNECTION } from '../constants/access-link';
import type { InviteProps } from '../types/access-link';
import { JoinPanel } from './join-panel';
import { LinkLayout } from './link-layout';
import { NewPasswordForm } from './new-password-form';
import { RegisterForm } from './register-form';

/** Одноразовая ссылка: приглашение в проект или новый пароль. Ключ - после "#" */
export function AccessLinkPage(): ReactNode {
  const token = useLocation({ select: (location) => location.hash });
  const link = useQuery(linkQuery(token));

  if (!token || link.isError) {
    const reason = token
      ? getErrorText(link.error, NO_CONNECTION)
      : 'Ссылка скопирована не полностью.';

    return (
      <LinkLayout title="Ссылка не открылась">
        <p className="mb-6 text-sm text-dim">{reason}</p>
        <Button asChild variant="secondary" size="lg">
          <Link to="/">Перейти в Bounce</Link>
        </Button>
      </LinkLayout>
    );
  }

  if (!link.data) {
    return (
      <LinkLayout title="Открываем ссылку">
        <Loading className="h-40 rounded-xl" />
      </LinkLayout>
    );
  }

  if (link.data.kind === 'password') {
    return (
      <LinkLayout title="Новый пароль">
        <NewPasswordForm token={token} view={link.data} />
      </LinkLayout>
    );
  }

  return <Invite token={token} invite={link.data} />;
}

/** Приглашение: новая учётная запись или вступление со своей */
function Invite({ token, invite }: InviteProps): ReactNode {
  const me = useMe();
  const title = `${invite.author} приглашает в проект "${invite.project}"`;

  // создателю проектов без 2FA сервер откажет: сначала подключение, потом обратно сюда
  if (me?.isTotpMissing) {
    setReturn(window.location.pathname + window.location.hash);

    return <Navigate to="/setup-2fa" />;
  }

  return (
    <LinkLayout title={title}>
      {me ? (
        <JoinPanel token={token} me={me} />
      ) : (
        <RegisterForm token={token} invite={invite} />
      )}
    </LinkLayout>
  );
}
