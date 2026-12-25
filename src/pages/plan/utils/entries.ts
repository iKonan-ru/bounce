import { findPostSong, getPostDate, PostStatus } from '@/entities/post';
import { getProjectRole, ProjectDirection } from '@/entities/project';
import { getSongForDisplay } from '@/entities/song';
import { getPublicationDay } from '@/entities/video-post';
import {
  convertToPlanTask,
  getPlanItems,
  getTaskMediaTitle,
  PlanItemKind,
} from '@/widgets/plan';
import type { PlanData, PlanEntry } from '../types/plan';

/**
 * Дела проекта: свои дела, начатые и назначенные этапы, публикации
 *
 * Доступ к проекту и включённые направления проверяются и для сохранённых на устройстве записей
 */
export function getPlanEntries(data: PlanData, userId: string): PlanEntry[] {
  const { project } = data;

  if (!getProjectRole(project, userId)) {
    return [];
  }

  const hasMusic = project.directions.includes(ProjectDirection.music);
  const hasVideo = project.directions.includes(ProjectDirection.video);
  const hasTasks = project.directions.includes(ProjectDirection.other);
  const hasRelease = hasMusic && project.music_release_enabled;
  const songs = hasMusic
    ? data.songs.map((song) => getSongForDisplay(song, hasRelease))
    : [];
  const videos = hasVideo ? data.videos : [];
  const open = getPlanItems(
    songs,
    data.tasks,
    videos,
    hasTasks ? data.taskStages : []
  );
  const done = data.tasks.filter((task) => task.done).map(convertToPlanTask);
  const work = [...open, ...done].map((item): PlanEntry => {
    const isTask = item.kind === PlanItemKind.Task;

    return {
      id: `${item.kind}:${item.id}`,
      kind: 'work',
      item: isTask
        ? { ...item, mediaTitle: getTaskMediaTitle(item.task, songs, videos) }
        : item,
      due: item.due,
      isDone: isTask && item.task.done,
      doneAt: isTask ? item.task.done_at : '',
      assignees: item.assignees,
    };
  });
  const posts = hasRelease ? data.posts : [];
  const music = posts.map((post): PlanEntry => {
    const due = getPostDate(post, songs);

    return {
      id: `music:${post.id}`,
      kind: 'music',
      post,
      songTitle: findPostSong(post, songs)?.title ?? '',
      due,
      isDone: post.status === PostStatus.published,
      doneAt: due,
      assignees: post.assignees,
    };
  });
  const videoPosts = hasVideo ? data.videoPosts : [];
  const video = videoPosts.map((post): PlanEntry => {
    const due = getPublicationDay(post);

    return {
      id: `video:${post.id}`,
      kind: 'video',
      post,
      videoTitle: videos.find((item) => item.id === post.video)?.title ?? '',
      due,
      isDone: post.status === PostStatus.published,
      doneAt: due,
      assignees: post.assignees ? [post.assignees] : [],
    };
  });

  return [...work, ...music, ...video];
}

/** Сделанное: сначала последнее */
export function sortDoneEntries(entries: readonly PlanEntry[]): PlanEntry[] {
  return entries
    .filter((entry) => entry.isDone)
    .toSorted((first, second) => second.doneAt.localeCompare(first.doneAt));
}
