import { ChevronRight, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { usersQuery } from '@/entities/user';
import { GROUP_ROWS } from '@/shared/constants';
import { Section } from '@/shared/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { LINK_ROW_CLASS_NAME } from '../constants/me';
import type { InvitedLinkProps } from '../types/me';

/** Ссылка на приглашённых: видна тому, кто кого-то пригласил */
export function InvitedLink({ userId }: InvitedLinkProps): ReactNode {
  const users = useQuery(usersQuery);
  const hasInvited = users.data?.some((user) => user.invited_by === userId);

  if (!hasInvited) {
    return null;
  }

  return (
    <Section title="Управление">
      <div className={GROUP_ROWS}>
        <Link to="/admin/users" className={LINK_ROW_CLASS_NAME}>
          <Users className="size-4 text-dim" />
          <span className="flex-1">Приглашённые</span>
          <ChevronRight className="size-4 text-dim/60" />
        </Link>
      </div>
    </Section>
  );
}
