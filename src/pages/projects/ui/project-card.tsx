import { Pin } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  AvatarStack,
  getProjectPeople,
  ProjectAvatar,
} from '@/entities/project';
import { cn } from '@/shared/utils';
import { Link } from '@tanstack/react-router';
import {
  CARD_AVATARS_MAX,
  PROJECT_CARD_CLASS_NAME,
} from '../constants/projects';
import type { ProjectCardProps } from '../types/layout';
import { ProjectMenu } from './project-menu';

/** Карточка проекта: аватар, название, участники и меню */
export function ProjectCard({
  project,
  isPinned,
  groupId,
  actions,
}: ProjectCardProps): ReactNode {
  const people = getProjectPeople(project).map((person) => person.user);
  const linkParams = { projectId: project.id };

  return (
    <li className="relative">
      <Link
        to="/p/$projectId"
        params={linkParams}
        className={cn(PROJECT_CARD_CLASS_NAME, { 'pr-13': actions.canArrange })}
      >
        <ProjectAvatar
          project={project}
          className="size-12 rounded-xl text-lg"
        />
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
      </Link>
      {actions.canArrange && (
        <div className="absolute inset-y-0 right-2 flex items-center">
          <ProjectMenu
            project={project}
            isPinned={isPinned}
            groupId={groupId}
            actions={actions}
          />
        </div>
      )}
    </li>
  );
}
