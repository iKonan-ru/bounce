import { Folder } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectAvatar } from '@/entities/project';
import { GROUP_AVATARS_MAX } from '../constants/layout';
import type { GroupFaceProps } from '../types/layout';
import { getProjectCountLabel } from '../utils/layout';

/** Содержимое карточки группы: значок из её проектов, название и число */
export function GroupFace({ group }: GroupFaceProps): ReactNode {
  const projects = [...group.pinned, ...group.projects];

  return (
    <>
      {projects.length > 0 ? (
        <span className="grid size-12 shrink-0 grid-cols-2 grid-rows-2 gap-0.75 rounded-xl bg-groove p-1.25">
          {projects.slice(0, GROUP_AVATARS_MAX).map((project) => (
            <ProjectAvatar
              key={project.id}
              project={project}
              className="size-full rounded-[5px] bg-panel text-[0.5625rem]"
            />
          ))}
        </span>
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-groove text-dim">
          <Folder className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{group.name}</span>
        <span className="mt-1.5 block text-sm/6 text-dim">
          {getProjectCountLabel(projects.length)}
        </span>
      </span>
    </>
  );
}
