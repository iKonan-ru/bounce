import type { ReactNode } from 'react';
import { useLayoutItem } from '@/features/project-layout';
import { cn } from '@/shared/utils';
import { Link } from '@tanstack/react-router';
import { PROJECT_CARD_CLASS_NAME } from '../constants/projects';
import type { ProjectCardProps } from '../types/layout';
import { ProjectFace } from './project-face';
import { ProjectMenu } from './project-menu';

/** Карточка проекта: переход в проект, перенос и меню */
export function ProjectCard({
  project,
  isPinned,
  groupId,
  actions,
}: ProjectCardProps): ReactNode {
  const { setNodeRef, listeners, dragClassName } = useLayoutItem(project.id);
  const linkParams = { projectId: project.id };

  return (
    <li ref={setNodeRef} className={cn('relative', dragClassName)}>
      <Link
        to="/p/$projectId"
        params={linkParams}
        className={cn(PROJECT_CARD_CLASS_NAME, { 'pr-13': actions.canArrange })}
        {...listeners}
      >
        <ProjectFace project={project} isPinned={isPinned} />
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
