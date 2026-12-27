import type { ReactNode } from 'react';
import { useClosedGroups } from '@/entities/project';
import { SIDEBAR_GROUPS_KEY } from '../constants/app-shell';
import type { SidebarProjectsProps } from '../types/app-shell';
import { SidebarGroup } from './sidebar-group';
import { SidebarProjectItem } from './sidebar-project-item';

/** Проекты боковой панели: закреплённые, затем группы и проекты в своём порядке */
export function SidebarProjects({
  projects,
  ...itemProps
}: SidebarProjectsProps): ReactNode {
  const { checkIsGroupOpen, onGroupToggle } =
    useClosedGroups(SIDEBAR_GROUPS_KEY);

  return (
    <>
      {projects.pinned.map((project) => (
        <SidebarProjectItem
          key={project.id}
          project={project}
          isPinned
          {...itemProps}
        />
      ))}
      {projects.items.map((item) =>
        item.group ? (
          <SidebarGroup
            key={item.id}
            group={item.group}
            isOpen={checkIsGroupOpen(item.id)}
            onToggle={onGroupToggle}
            {...itemProps}
          />
        ) : (
          <SidebarProjectItem
            key={item.id}
            project={item.project}
            {...itemProps}
          />
        )
      )}
    </>
  );
}
