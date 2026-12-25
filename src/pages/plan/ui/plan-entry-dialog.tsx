import type { ReactNode } from 'react';
import { PlanItemKind, StageDialog, TaskDialog } from '@/widgets/plan';
import { PostDialog, PublicationDialog } from '@/widgets/posts';
import type { PlanEntryDialogProps } from '../types/plan';

/** Подробности дела, этапа или публикации - в окне исходной записи */
export function PlanEntryDialog({
  entry,
  projectId,
  canWork,
  onClose,
}: PlanEntryDialogProps): ReactNode {
  const onOpenChange = (isOpen: boolean): void => {
    if (!isOpen) {
      onClose();
    }
  };
  const dialogProps = { canWork, open: true, onOpenChange };

  if (entry.kind === 'music') {
    return <PostDialog post={entry.post} {...dialogProps} />;
  }

  if (entry.kind === 'video') {
    return (
      <PublicationDialog
        projectId={projectId}
        post={entry.post}
        canWork={canWork}
        onClose={onClose}
      />
    );
  }

  const { item } = entry;

  switch (item.kind) {
    case PlanItemKind.Task:
      return <TaskDialog task={item.task} {...dialogProps} />;
    case PlanItemKind.TaskStage:
      return (
        <StageDialog
          stage={item.stage}
          isTasks
          projectId={projectId}
          {...dialogProps}
        />
      );
    case PlanItemKind.VideoStage:
      return (
        <StageDialog
          stage={item.stage}
          video={item.video}
          projectId={projectId}
          {...dialogProps}
        />
      );
    default:
      return (
        <StageDialog
          stage={item.stage}
          song={item.song}
          projectId={projectId}
          {...dialogProps}
        />
      );
  }
}
