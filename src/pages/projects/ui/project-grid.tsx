import type { ReactNode } from 'react';
import type { Project } from '@/entities/project';
import { PROJECT_GRID_CLASS_NAME } from '../constants/layout';
import type { ProjectGridProps } from '../types/layout';
import { ProjectCard } from './project-card';

/** Карточки проектов: закреплённые первыми */
export function ProjectGrid({
  pinned = [],
  projects = [],
  groupId,
  actions,
}: ProjectGridProps): ReactNode {
  const renderCard = (project: Project, isPinned: boolean): ReactNode => (
    <ProjectCard
      key={project.id}
      project={project}
      isPinned={isPinned}
      groupId={groupId}
      actions={actions}
    />
  );

  return (
    <ul className={PROJECT_GRID_CLASS_NAME}>
      {pinned.map((project) => renderCard(project, true))}
      {projects.map((project) => renderCard(project, false))}
    </ul>
  );
}
