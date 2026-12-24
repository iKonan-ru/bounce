import { UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { SectionButton } from '@/shared/ui';
import type { ProjectInvitesProps } from '../types/access-links';
import { InviteDialog } from './invite-dialog';

/** Пригласить человека в проект по ссылке */
export function InviteButton({ projectId }: ProjectInvitesProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);

  const onClick = (): void => {
    setIsOpen(true);
  };

  return (
    <>
      <SectionButton icon={<UserPlus />} onClick={onClick}>
        Пригласить
      </SectionButton>
      <InviteDialog
        projectId={projectId}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}
