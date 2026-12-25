import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAccess } from '@/entities/project';
import { updateTaskStage } from '@/entities/project-task';
import type { StageStatus } from '@/entities/song';
import { updateStage, STAGE_STATUS_LABEL } from '@/entities/song';
import { updateVideoStage } from '@/entities/video';
import { getErrorText } from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import { useQueryClient } from '@tanstack/react-query';
import type { StageTarget, UseStageStatusResult } from '../types/stage-swipe';

/** Смена статуса этапа прямо в строке: свайпом или отметкой, с отменой в сообщении */
export function useStageStatus({
  projectId,
  songId,
  stage,
  isTasks = false,
}: StageTarget): UseStageStatusResult {
  const { canWork } = useAccess(projectId);
  const client = useQueryClient();
  const busy = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  const saveStatus = (status: StageStatus): Promise<void> => {
    if (songId) {
      return updateStage(client, songId, stage.id, { status });
    }

    return isTasks
      ? updateTaskStage(client, stage.id, { status })
      : updateVideoStage(client, stage.id, { status });
  };

  const changeStatus = async (status: StageStatus): Promise<boolean> => {
    if (busy.current || !canWork) {
      return false;
    }

    busy.current = true;
    setIsBusy(true);

    try {
      await saveStatus(status);

      return true;
    } catch (error) {
      toast.error(getErrorText(error, SAVE_FAILED));

      return false;
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  };

  const onStatusChange = (status: StageStatus): void => {
    const previous = stage.status;
    const onUndo = (): void => {
      void changeStatus(previous);
    };
    void changeStatus(status).then((saved) => {
      if (saved) {
        toast(`${stage.title}: ${STAGE_STATUS_LABEL[status]}`, {
          id: `stage-status-${stage.id}`,
          action: { label: 'Отменить', onClick: onUndo },
        });
      }
    });
  };

  return { canWork, isBusy, onStatusChange };
}
