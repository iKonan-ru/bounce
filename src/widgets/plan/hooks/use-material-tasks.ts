import { useState } from 'react';
import { useAccess } from '@/entities/project';
import { tasksQuery } from '@/entities/task';
import { useQuery } from '@tanstack/react-query';
import type {
  MaterialTasksProps,
  UseMaterialTasksResult,
} from '../types/material-tasks';
import { getPlanItems, groupPlanItems } from '../utils/plan';

/** Дела одной песни или одного видео: ближайшие сверху, без срока - в конце */
export function useMaterialTasks({
  projectId,
  songId = '',
  videoId = '',
}: MaterialTasksProps): UseMaterialTasksResult {
  const { canWork } = useAccess(projectId);
  const tasks = useQuery(tasksQuery(projectId));
  const [openedId, setOpenedId] = useState<string>();
  const [isCreating, setIsCreating] = useState(false);
  const all = tasks.data ?? [];
  const own = all.filter((task) =>
    songId ? task.song === songId : task.video === videoId
  );
  const items = groupPlanItems(getPlanItems([], own), new Date()).flatMap(
    (group) => group.items
  );

  return {
    items,
    media: { song: songId, video: videoId },
    canWork,
    isError: tasks.isError && !tasks.data,
    // среди всех: смена привязки в окне не должна его закрыть
    opened: all.find((task) => task.id === openedId),
    isCreating,
    onOpen: setOpenedId,
    onDialogOpenChange: (isOpen) => {
      if (!isOpen) {
        setOpenedId(undefined);
      }
    },
    onCreateClick: () => {
      setIsCreating(true);
    },
    onCreateClose: () => {
      setIsCreating(false);
    },
  };
}
