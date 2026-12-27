import type { ReactNode } from 'react';
import { useOpenGroups } from '@/entities/project';
import { DragAxis, LayoutDragArea } from '@/features/project-layout';
import { SIDEBAR_GROUPS_KEY } from '../constants/app-shell';
import type { SidebarProjectsProps } from '../types/app-shell';
import { SidebarCopy } from './sidebar-copy';
import { SidebarGroup } from './sidebar-group';
import { SidebarProjectItem } from './sidebar-project-item';

/** Проекты боковой панели: закреплённые, затем группы и проекты в своём порядке */
export function SidebarProjects({
  projects,
  canArrange,
  onLayoutEdit,
  ...itemProps
}: SidebarProjectsProps): ReactNode {
  const { checkIsGroupOpen, onGroupToggle } = useOpenGroups(
    SIDEBAR_GROUPS_KEY,
    true
  );

  return (
    // в свёрнутой панели нажатие открывает меню разделов: переносить только в развёрнутой
    <LayoutDragArea
      arranged={projects}
      axis={DragAxis.Column}
      canArrange={canArrange && itemProps.isWide}
      onLayoutEdit={onLayoutEdit}
      renderCopy={(item) => <SidebarCopy item={item} />}
    >
      <div className="flex flex-col gap-1 [--gap:0.25rem]">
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
      </div>
    </LayoutDragArea>
  );
}
