import { toast } from 'sonner';
import { updateTaskStage } from '@/entities/project-task';
import { StageStatus, updateStage } from '@/entities/song';
import { updateTask } from '@/entities/task';
import { updateVideoStage } from '@/entities/video';
import { getErrorText } from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import { useLeaving } from '@/shared/hooks';
import { useQueryClient } from '@tanstack/react-query';
import type { PlanItem } from '../types/plan';
import { PlanItemKind } from '../types/plan';
import type { UseWorkRowResult } from '../types/plan-row';
import { getPlanItemSource } from '../utils/plan-row';

/** Строка дела или этапа: отметка "готово" с отменой в сообщении */
export function useWorkRow(item: PlanItem): UseWorkRowResult {
  const client = useQueryClient();
  const { isLeaving, leave } = useLeaving();
  const isTask = item.kind === PlanItemKind.Task;
  const title = isTask ? item.task.title : item.stage.title;
  const isDone = isTask && item.task.done;

  // отмена возвращает этапу тот статус, с которым его отметили
  const save = (isNowDone: boolean): Promise<void> => {
    if (item.kind === PlanItemKind.Task) {
      return updateTask(client, item.task, { done: isNowDone });
    }

    const patch = { status: isNowDone ? StageStatus.done : item.stage.status };

    if (item.kind === PlanItemKind.TaskStage) {
      return updateTaskStage(client, item.stage.id, patch);
    }

    return item.kind === PlanItemKind.VideoStage
      ? updateVideoStage(client, item.stage.id, patch)
      : updateStage(client, item.song.id, item.stage.id, patch);
  };
  const showError = (error: unknown): void => {
    toast.error(getErrorText(error, SAVE_FAILED));
  };
  const onUndoClick = (): void => {
    void save(false).catch(showError);
  };
  const showDoneToast = (): void => {
    toast(`${title}: готово`, {
      action: { label: 'Отменить', onClick: onUndoClick },
    });
  };

  const onDoneChange = (isNowDone: boolean): void => {
    if (!isNowDone) {
      void save(false).catch(showError);

      return;
    }

    leave(() => {
      save(true).then(showDoneToast).catch(showError);
    });
  };

  return {
    title,
    source: getPlanItemSource(item),
    isChecked: isDone !== isLeaving,
    isLeaving,
    onDoneChange,
  };
}
