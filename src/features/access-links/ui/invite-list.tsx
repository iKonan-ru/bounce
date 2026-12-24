import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { ROLE_LABEL } from '@/entities/project';
import { getErrorText, queryKeys } from '@/shared/api';
import { GROUP_ROWS } from '@/shared/constants';
import { Button, Section } from '@/shared/ui';
import { getDateLabel } from '@/shared/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invitesQuery, revokeInvite } from '../api/access-links';
import type {
  InviteRowProps,
  ProjectInvitesProps,
} from '../types/access-links';

/** Приглашения, которые ещё не приняли; нет таких - нет и раздела */
export function InviteList({ projectId }: ProjectInvitesProps): ReactNode {
  const queryClient = useQueryClient();
  const invites = useQuery(invitesQuery(projectId));
  const revoke = useMutation({
    mutationFn: revokeInvite,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.invites(projectId),
      }),
    onError: (error) =>
      toast.error(getErrorText(error, 'Приглашение не отозвано')),
  });
  const hasInvites = (invites.data ?? []).length > 0;

  if (!hasInvites) {
    return null;
  }

  return (
    <Section title="Приглашения">
      <ul className={GROUP_ROWS}>
        {invites.data?.map((invite) => (
          <InviteRow
            key={invite.id}
            invite={invite}
            isBusy={revoke.isPending}
            onRevoke={revoke.mutate}
          />
        ))}
      </ul>
    </Section>
  );
}

/** Приглашение: для кого, с каким доступом и до какого дня */
function InviteRow({ invite, isBusy, onRevoke }: InviteRowProps): ReactNode {
  const onRevokeClick = (): void => {
    onRevoke(invite.id);
  };

  return (
    <li className="flex min-h-12 items-center gap-3 px-4 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate">{invite.name}</p>
        <p className="text-xs text-dim">
          {ROLE_LABEL[invite.role]} · до {getDateLabel(invite.expires_at)}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="-mr-2 text-dim"
        aria-label={`Отозвать приглашение: ${invite.name}`}
        disabled={isBusy}
        onClick={onRevokeClick}
      >
        Отозвать
      </Button>
    </li>
  );
}
