import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { DeadlineLinkProps } from '../types/calendar';

/** Срок открывается в своём разделе: дело, этап и публикация - в "Делах", релиз - на странице песни */
export function DeadlineLink({
  deadline: { target },
  projectId,
  ...props
}: DeadlineLinkProps): ReactNode {
  if (target.kind === 'song') {
    return (
      <Link
        to="/p/$projectId/songs/$songId"
        params={{ projectId, songId: target.song.id }}
        {...props}
      />
    );
  }

  return (
    <Link
      to="/p/$projectId/plan"
      params={{ projectId }}
      hash={target.recordId}
      {...props}
    />
  );
}
