import { ChevronDown, Folder, FolderOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import type { Project } from '@/entities/project';
import { useGroupContent, useLayoutItem } from '@/features/project-layout';
import { Collapse } from '@/shared/ui';
import { cn } from '@/shared/utils';
import type { SidebarGroupProps } from '../types/app-shell';
import { getNavTip } from '../utils/app-shell';
import { NavLabel } from './nav-label';
import { SidebarProjectItem } from './sidebar-project-item';

/** Группа проектов в боковой панели; с открытым проектом разворачивается сама */
export function SidebarGroup({
  group,
  isOpen,
  onToggle,
  ...itemProps
}: SidebarGroupProps): ReactNode {
  const { currentProjectId, isWide, itemClassName } = itemProps;
  const contentId = useId();
  const row = useLayoutItem(group.id, isOpen);
  const content = useGroupContent(group.id, isOpen);
  const hasCurrent = [...group.pinned, ...group.projects].some(
    (project) => project.id === currentProjectId
  );
  const onToggleClick = (): void => onToggle(group.id);
  const expandRef = useRef(onToggleClick);
  expandRef.current = isOpen ? () => undefined : onToggleClick;

  // только при переходе в проект группы: дальше её можно свернуть
  useEffect(() => {
    if (hasCurrent) {
      expandRef.current();
    }
  }, [hasCurrent, currentProjectId]);

  const GroupIcon = isOpen ? FolderOpen : Folder;
  const renderProject = (project: Project, isPinned: boolean): ReactNode => (
    <SidebarProjectItem
      key={project.id}
      project={project}
      isPinned={isPinned}
      {...itemProps}
    />
  );

  return (
    <div {...row.motionProps} className="flex flex-col">
      <div ref={row.setNodeRef} className={row.dragClassName}>
        <button
          type="button"
          onClick={onToggleClick}
          aria-label={`Группа: ${group.name}`}
          title={getNavTip(group.name, isWide)}
          aria-expanded={isOpen}
          aria-controls={contentId}
          className={cn(
            itemClassName,
            'w-full text-dim hover:bg-groove/60 hover:text-ink'
          )}
          {...row.listeners}
        >
          <GroupIcon className="size-4 shrink-0" strokeWidth={1.75} />
          <NavLabel text={group.name} isWide={isWide} />
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'ml-auto size-4 shrink-0 transition-[rotate,opacity] duration-200 ease-out-soft motion-reduce:transition-none',
              { '-rotate-90': !isOpen, 'opacity-0': !isWide }
            )}
          />
        </button>
      </div>
      <Collapse isOpen={isOpen}>
        <div
          ref={content.setNodeRef}
          id={contentId}
          className={cn(
            'flex flex-col gap-1 py-1',
            { 'pl-3': isWide },
            content.dragClassName
          )}
        >
          {group.pinned.map((project) => renderProject(project, true))}
          {group.projects.map((project) => renderProject(project, false))}
        </div>
      </Collapse>
    </div>
  );
}
