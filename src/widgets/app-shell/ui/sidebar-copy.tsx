import { Folder } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectAvatar } from '@/entities/project';
import type { SidebarCopyProps } from '../types/app-shell';

/** Строка проекта или группы под указателем во время переноса */
export function SidebarCopy({ item }: SidebarCopyProps): ReactNode {
  return (
    <div className="flex h-10 items-center gap-2.5 px-1.5 text-sm">
      {item.project ? (
        <ProjectAvatar
          project={item.project}
          className="size-7 shrink-0 rounded-md text-xs"
        />
      ) : (
        <Folder className="mx-1.5 size-4 shrink-0" strokeWidth={1.75} />
      )}
      <span className="truncate">{(item.project ?? item.group).name}</span>
    </div>
  );
}
