import { useMemo } from 'react';
import { postsQuery } from '@/entities/post';
import { projectQuery, useAccess } from '@/entities/project';
import { taskStagesQuery } from '@/entities/project-task';
import { songsQuery } from '@/entities/song';
import { tasksQuery } from '@/entities/task';
import { videosQuery } from '@/entities/video';
import { videoPostsQuery } from '@/entities/video-post';
import { useIsOnline, useMe } from '@/shared/hooks';
import { useQuery } from '@tanstack/react-query';
import type { UsePlanEntriesResult } from '../types/plan-entry';
import { getPlanEntries } from '../utils/plan-entries';

/** Дела проекта: одни и те же для раздела "Дела" и сроков в календаре */
export function usePlanEntries(projectId: string): UsePlanEntriesResult {
  const meId = useMe()?.id ?? '';
  const isOnline = useIsOnline();
  const access = useAccess(projectId);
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

  const entries = useMemo(
    () =>
      project.data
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
        : [],
    [
      project.data,
      tasks.data,
      songs.data,
      posts.data,
      videos.data,
      videoPosts.data,
      taskStages.data,
      meId,
    ]
  );

  return {
    entries,
    isLoading:
      isOnline && required.some((query) => !query.data && query.isFetching),
    isError: required.some((query) => query.isError),
    isIncomplete: required.some((query) => !query.data),
  };
}
