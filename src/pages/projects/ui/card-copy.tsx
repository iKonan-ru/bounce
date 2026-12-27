import type { ReactNode } from 'react';
import type { CardCopyProps } from '../types/layout';
import { GroupFace } from './group-face';
import { ProjectFace } from './project-face';

/** Карточка под указателем во время переноса */
export function CardCopy({ item }: CardCopyProps): ReactNode {
  return (
    <div className="flex items-center gap-4 p-4">
      {item.project ? (
        <ProjectFace project={item.project} isPinned={false} />
      ) : (
        <GroupFace group={item.group} />
      )}
    </div>
  );
}
