import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { usersQuery } from '@/entities/user';
import { GROUP_ROWS } from '@/shared/constants';
import { useMe } from '@/shared/hooks';
import { Button, PageHeader, Loading } from '@/shared/ui';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { storageQuery } from '../api/storage';
import { ADMIN_CRUMBS } from '../constants/admin-users';
import { NewUserDialog } from './new-user-dialog';
import { StorageStatus } from './storage-status';
import { UserRow } from './user-row';

/**
 * Учётные записи: администратор обслуживает все, остальные видят только тех, кого пригласили:
 * могут их удалить, а создатели проектов - и выдать ссылку для нового пароля
 */
export function AdminUsersPage(): ReactNode {
  const me = useMe();
  const users = useQuery(usersQuery);
  const [isCreating, setIsCreating] = useState(false);
  const isAdmin = Boolean(me?.isAdmin);
  const storage = useQuery({ ...storageQuery, enabled: isAdmin });
  // от удалённых остаётся только подпись под записями
  const listed = (users.data ?? []).filter(
    (user) => !user.deleted && (isAdmin || user.invited_by === me?.id)
  );
  const isEmpty = users.isSuccess && listed.length === 0;
  const hasLoadError = users.isError && !users.data;

  const onNewUserClick = (): void => {
    setIsCreating(true);
  };

  if (me && !isAdmin && isEmpty) {
    return <Navigate to="/me" />;
  }

  const title = isAdmin ? 'Пользователи' : 'Приглашённые';
  const newUserButton = (
    <Button onClick={onNewUserClick}>
      <Plus data-icon="inline-start" />
      Новый пользователь
    </Button>
  );

  return (
    <section className="max-w-2xl">
      <PageHeader
        crumbs={ADMIN_CRUMBS}
        title={title}
        actions={isAdmin && newUserButton}
      />
      {storage.data && <StorageStatus storage={storage.data} />}
      {users.isPending && <Loading className="h-40 rounded-xl" />}
      {hasLoadError && (
        <p className="text-led-red">Список пользователей не загрузился.</p>
      )}
      {listed.length > 0 && (
        <ul className={GROUP_ROWS}>
          {listed.map((user) => {
            const isSelf = user.id === me?.id;

            return (
              <UserRow
                key={user.id}
                user={user}
                isSelf={isSelf}
                isAdmin={isAdmin}
                usage={storage.data?.users[user.id]}
              />
            );
          })}
        </ul>
      )}
      <NewUserDialog open={isCreating} onOpenChange={setIsCreating} />
    </section>
  );
}
