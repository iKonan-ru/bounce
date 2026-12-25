import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAccess } from '@/entities/project';
import { STAGE_STATUS_LABEL, StageStatus } from '@/entities/song';
import {
  getCollection,
  pb,
  Collections,
  queryKeys,
  getErrorText,
} from '@/shared/api';
import { MOBILE_QUERY } from '@/shared/constants';
import { useMediaQuery } from '@/shared/hooks';
import { useQueryClient } from '@tanstack/react-query';
import type { StageTarget } from '../types/stage-swipe';
import { getNextStageStatus } from '../utils/next-status';
import { useStageStatus } from './use-stage-status';

/** Права, сохранение статуса с отменой и подтвержденное удаление */
export function useStageSwipe(props: StageTarget) {
  const { projectId, songId, stage, isTasks = false } = props;
  const access = useAccess(projectId);
  const status = useStageStatus(props);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const client = useQueryClient();
  const busy = useRef(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const isBusy = status.isBusy || isDeleting;
  const nextStatus = getNextStageStatus(stage.status);

  const sectionCollection = isTasks
    ? Collections.OtherStages
    : Collections.VideoStages;
  const sectionKey = isTasks ? queryKeys.taskStages.all : queryKeys.videos.all;

  const onAdvance = (): void => {
    if (nextStatus) {
      status.onStatusChange(nextStatus);
    }
  };
  const onDeleteClick = (): void => setIsConfirming(true);
  const onDeleteConfirm = async (): Promise<void> => {
    if (busy.current || !access.canEdit) {
      return;
    }

    busy.current = true;
    setIsDeleting(true);

    try {
      await getCollection(
        pb,
        songId ? Collections.SongStages : sectionCollection
      ).delete(stage.id);
      setIsConfirming(false);
      await client.invalidateQueries({
        queryKey: songId ? queryKeys.songs.all : sectionKey,
      });
    } catch (error) {
      toast.error(getErrorText(error, 'Этап не удален'));
    } finally {
      busy.current = false;
      setIsDeleting(false);
    }
  };

  return {
    isBusy,
    isConfirming,
    setIsConfirming,
    canAdvance: isMobile && access.canWork && nextStatus !== null && !isBusy,
    canDelete: isMobile && access.canEdit && !isBusy,
    isFinishing: nextStatus === StageStatus.done,
    advanceLabel: nextStatus ? STAGE_STATUS_LABEL[nextStatus] : '',
    onAdvance,
    onDeleteClick,
    onDeleteConfirm,
  };
}
