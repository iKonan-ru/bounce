import { Pin } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  AvatarStack,
  getProjectPeople,
  ProjectAvatar,
} from '@/entities/project';
import { CARD_AVATARS_MAX } from '../constants/projects';
import type { ProjectFaceProps } from '../types/layout';

/** Содержимое карточки проекта: аватар, название и участники */
export function ProjectFace({
  project,
  isPinned,
}: ProjectFaceProps): ReactNode {
  const people = getProjectPeople(project).map((person) => person.user);

  return (
    <>
      <ProjectAvatar project={project} className="size-12 rounded-xl text-lg" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium">{project.name}</span>
          {isPinned && (
            <Pin
              role="img"
              aria-label="Закреплён"
              className="size-3.5 shrink-0 text-dim"
            />
          )}
        </span>
        <AvatarStack
          users={people}
          maxCount={CARD_AVATARS_MAX}
          className="mt-1.5"
        />
      </span>
    </>
  );
}
