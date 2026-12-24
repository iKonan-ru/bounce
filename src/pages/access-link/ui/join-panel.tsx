import type { ReactNode } from 'react';
import { joinByLink } from '@/features/access-links';
import { logout } from '@/features/auth';
import { getErrorText, queryKeys } from '@/shared/api';
import { Button } from '@/shared/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { NO_CONNECTION } from '../constants/access-link';
import type { JoinProps } from '../types/access-link';

/** Вход уже выполнен: вступить со своей учётной записью */
export function JoinPanel({ token, me }: JoinProps): ReactNode {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const join = useMutation({
    mutationFn: () => joinByLink(token),
    onSuccess: async (projectId) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
      await navigate({
        to: '/p/$projectId',
        params: { projectId },
        replace: true,
      });
    },
  });
  const error = join.isError && getErrorText(join.error, NO_CONNECTION);

  const onJoinClick = (): void => {
    join.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-dim">
        Вы вошли как {me.name} (@{me.username}).
      </p>
      {error && <p className="text-sm text-led-red">{error}</p>}
      <Button size="lg" disabled={join.isPending} onClick={onJoinClick}>
        Присоединиться
      </Button>
      <Button variant="ghost" disabled={join.isPending} onClick={logout}>
        Выйти и войти по-другому
      </Button>
    </div>
  );
}
