import { useState } from 'react';
import { postsQuery } from '@/entities/post';
import { projectQuery, useAccess } from '@/entities/project';
import { taskStagesQuery } from '@/entities/project-task';
import { songsQuery } from '@/entities/song';
import type { Task } from '@/entities/task';
import { tasksQuery } from '@/entities/task';
import { videosQuery } from '@/entities/video';
import { videoPostsQuery } from '@/entities/video-post';
import { useIsOnline, useMe } from '@/shared/hooks';
import { Bucket } from '@/shared/types';
import { checkIsAssignedTo } from '@/shared/utils';
import { groupPlanItems } from '@/widgets/plan';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import type { UsePlanResult } from '../types/plan';
import { PlanScope } from '../types/plan';
import { getPlanEntries, sortDoneEntries } from '../utils/entries';

/** Раздел "Дела": записи проекта, вкладки "Мои" и "Все", группы по срокам */
export function usePlan(): UsePlanResult {
  const { projectId } = useParams({ from: '/app/p/$projectId' });
  const meId = useMe()?.id ?? '';
  const isOnline = useIsOnline();
  const access = useAccess(projectId);
  const [scope, setScope] = useState<PlanScope>(PlanScope.Mine);
  // пока не нажали: раскрыто, если дел со сроком нет и смотреть больше не на что
  const [undatedChoice, setUndatedChoice] = useState<boolean>();
  const [isDoneOpen, setIsDoneOpen] = useState(false);
  const [openedId, setOpenedId] = useState<string>();
  const [isCreating, setIsCreating] = useState(false);

  const project = useQuery(projectQuery(projectId));
  const tasks = useQuery(tasksQuery(projectId));
  const songs = useQuery({
    ...songsQuery(projectId),
    enabled: access.isMusicEnabled,
  });
  const posts = useQuery({
    ...postsQuery(projectId),
    enabled: access.isReleaseEnabled,
  });
  const videos = useQuery({
    ...videosQuery(projectId),
    enabled: access.isVideoEnabled,
  });
  const videoPosts = useQuery({
    ...videoPostsQuery(projectId),
    enabled: access.isVideoEnabled,
  });
  const taskStages = useQuery({
    ...taskStagesQuery(projectId),
    enabled: access.isTasksEnabled,
  });
  const required = [
    project,
    tasks,
    ...(access.isMusicEnabled ? [songs] : []),
    ...(access.isReleaseEnabled ? [posts] : []),
    ...(access.isVideoEnabled ? [videos, videoPosts] : []),
    ...(access.isTasksEnabled ? [taskStages] : []),
  ];

  const all = project.data
    ? getPlanEntries(
        {
          project: project.data,
          tasks: tasks.data ?? [],
          songs: songs.data ?? [],
          posts: posts.data ?? [],
          videos: videos.data ?? [],
          videoPosts: videoPosts.data ?? [],
          taskStages: taskStages.data ?? [],
        },
        meId
      )
    : [];
  const mine = all.filter((entry) => checkIsAssignedTo(entry, meId));
  const shown = scope === PlanScope.Mine ? mine : all;
  const allOpen = all.filter((entry) => !entry.isDone);
  const mineOpen = mine.filter((entry) => !entry.isDone);
  const open = scope === PlanScope.Mine ? mineOpen : allOpen;
  const buckets = groupPlanItems(open, new Date());
  const groups = buckets.filter((group) => group.bucket !== Bucket.None);
  const undated = open.filter((entry) => !entry.due);
  const isUndatedOpen = undatedChoice ?? groups.length === 0;

  // новое дело должно быть видно сразу, даже чужое или без срока
  const onCreated = (task: Task): void => {
    if (!task.assignees.includes(meId)) {
      setScope(PlanScope.All);
    }

    if (!task.due) {
      setUndatedChoice(true);
    }
  };

  return {
    projectId,
    canWork: access.canWork,
    scope,
    scopeOptions: [
      { value: PlanScope.Mine, label: 'Мои', count: mineOpen.length },
      { value: PlanScope.All, label: 'Все', count: allOpen.length },
    ],
    onScopeSelect: setScope,
    groups,
    undated,
    isUndatedOpen,
    onUndatedToggle: () => {
      setUndatedChoice(!isUndatedOpen);
    },
    done: sortDoneEntries(shown),
    isDoneOpen,
    onDoneToggle: () => {
      setIsDoneOpen(!isDoneOpen);
    },
    isAllEmpty: allOpen.length === 0,
    isEmpty: open.length === 0,
    isOnline,
    isLoading:
      isOnline && required.some((query) => !query.data && query.isFetching),
    isError: required.some((query) => query.isError),
    isIncomplete: required.some((query) => !query.data),
    // среди всех: сменил исполнителя в окне - окно не закрывается
    opened: all.find((entry) => entry.id === openedId),
    onOpen: setOpenedId,
    onClose: () => {
      setOpenedId(undefined);
    },
    isCreating,
    onCreateClick: () => {
      setIsCreating(true);
    },
    onCreateClose: () => {
      setIsCreating(false);
    },
    onCreated,
  };
}
