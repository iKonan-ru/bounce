import type { Post } from '@/entities/post';
import type { ProjectTask, TaskStage } from '@/entities/project-task';
import type { SongWithStages } from '@/entities/song';
import { getOrderedStages } from '@/entities/song';
import type { Task } from '@/entities/task';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import { Collections, getCollection } from '@/shared/api';
import type { AbstractObject } from '@/shared/types';
import type { MaterialKind, Reader } from '../types/mcp';
import { getSongFiles, getVideoFiles } from '../utils/files';
import {
  checkHasRelease,
  compact,
  getPostView,
  getSongView,
  getStageView,
  getTaskCardView,
  getTaskView,
  getVideoPostView,
  getVideoView,
} from '../utils/views';
import { getProject, getProjectCondition } from './reader';

/** Этапы песни приходят вместе с ней */
const SONG_EXPAND = 'song_stages_via_song';

/** Этапы видео приходят вместе с ним */
const VIDEO_EXPAND = 'video_stages_via_video';

/** Песни без текстов: в списке они не нужны, а занимают больше всего */
export function readSongs(
  reader: Reader,
  projectId?: string
): Promise<SongWithStages[]> {
  return getCollection(
    reader.client,
    Collections.Songs
  ).getFullList<SongWithStages>({
    filter: getProjectCondition(reader, projectId),
    sort: 'position,-created',
    expand: SONG_EXPAND,
    fields:
      'id,project,title,status,key,bpm,target_release,bandlink,position,expand',
  });
}

/** Видео с этапами, без сценариев */
export function readVideos(
  reader: Reader,
  projectId?: string
): Promise<Video[]> {
  return getCollection(reader.client, Collections.Videos).getFullList<Video>({
    filter: getProjectCondition(reader, projectId),
    sort: 'position,-created',
    expand: VIDEO_EXPAND,
    fields: 'id,project,title,status,aspect,position,expand',
  });
}

/** Этапы карточек задач вместе с карточкой */
export function readTaskStages(
  reader: Reader,
  projectId?: string
): Promise<TaskStage[]> {
  return getCollection(
    reader.client,
    Collections.OtherStages
  ).getFullList<TaskStage>({
    filter: getProjectCondition(reader, projectId),
    sort: 'position,created',
    expand: 'project_task',
  });
}

/** Карточки задач с ходом работы */
async function listTaskCards(
  reader: Reader,
  projectId?: string
): Promise<AbstractObject[]> {
  const [cards, stages] = await Promise.all([
    getCollection(
      reader.client,
      Collections.ProjectTasks
    ).getFullList<ProjectTask>({
      filter: getProjectCondition(reader, projectId),
      sort: 'position,-created',
    }),
    readTaskStages(reader, projectId),
  ]);

  return cards.map((card) =>
    getTaskCardView(
      reader,
      card,
      stages.filter((stage) => stage.project_task === card.id)
    )
  );
}

/** Песни, видео и карточки задач: одного вида или все */
export async function listMaterials(
  reader: Reader,
  projectId?: string,
  kind?: MaterialKind
): Promise<AbstractObject[]> {
  if (projectId) {
    getProject(reader, projectId);
  }

  const checkIsWanted = (value: MaterialKind): boolean =>
    !kind || kind === value;
  const [songs, videos, cards] = await Promise.all([
    checkIsWanted('song') ? readSongs(reader, projectId) : [],
    checkIsWanted('video') ? readVideos(reader, projectId) : [],
    checkIsWanted('task') ? listTaskCards(reader, projectId) : [],
  ]);

  return [
    ...songs.map((song) => getSongView(reader, song)),
    ...videos.map((video) => getVideoView(reader, video)),
    ...cards,
  ];
}

/** Дела песни или видео */
async function listMaterialTasks(
  reader: Reader,
  field: 'song' | 'video',
  id: string
): Promise<AbstractObject[]> {
  const tasks = await getCollection(
    reader.client,
    Collections.Tasks
  ).getFullList<Task>({
    filter: reader.client.filter(`${field} = {:id}`, { id }),
    sort: 'created',
  });

  return tasks.map((task) => getTaskView(reader, task));
}

/** Песня целиком */
async function readSong(reader: Reader, id: string): Promise<AbstractObject> {
  const song = await getCollection(
    reader.client,
    Collections.Songs
  ).getOne<SongWithStages>(id, { expand: SONG_EXPAND });
  const project = getProject(reader, song.project);
  const [tasks, posts] = await Promise.all([
    listMaterialTasks(reader, 'song', id),
    checkHasRelease(project)
      ? getCollection(reader.client, Collections.Posts).getFullList<Post>({
          filter: reader.client.filter('song = {:id}', { id }),
          sort: 'created',
        })
      : [],
  ]);

  return compact({
    ...getSongView(reader, song),
    stages: getOrderedStages(song).map((stage) => getStageView(reader, stage)),
    tasks,
    publications: posts.map((post) => getPostView(reader, post, [song])),
    lyrics: song.lyrics,
    files: getSongFiles(song, checkHasRelease(project)),
  });
}

/** Видео целиком */
async function readVideo(reader: Reader, id: string): Promise<AbstractObject> {
  const video = await getCollection(
    reader.client,
    Collections.Videos
  ).getOne<Video>(id, { expand: VIDEO_EXPAND });
  getProject(reader, video.project);
  const [tasks, posts] = await Promise.all([
    listMaterialTasks(reader, 'video', id),
    getCollection(reader.client, Collections.VideoPosts).getFullList<VideoPost>(
      {
        filter: reader.client.filter('video = {:id}', { id }),
        sort: 'scheduled_at,created',
      }
    ),
  ]);

  return compact({
    ...getVideoView(reader, video),
    description: video.description,
    script: video.script,
    links: (video.materials ?? []).map(({ name, url }) => ({ name, url })),
    stages: (video.expand?.video_stages_via_video ?? [])
      .toSorted((first, second) => first.position - second.position)
      .map((stage) => getStageView(reader, stage)),
    tasks,
    publications: posts.map((post) => getVideoPostView(reader, post)),
    files: getVideoFiles(video),
  });
}

/** Карточка задачи целиком */
async function readTaskCard(
  reader: Reader,
  id: string
): Promise<AbstractObject> {
  const [card, stages] = await Promise.all([
    getCollection(reader.client, Collections.ProjectTasks).getOne<ProjectTask>(
      id
    ),
    getCollection(
      reader.client,
      Collections.OtherStages
    ).getFullList<TaskStage>({
      filter: reader.client.filter('project_task = {:id}', { id }),
      sort: 'position,created',
    }),
  ]);
  getProject(reader, card.project);

  return compact({
    ...getTaskCardView(reader, card, stages),
    stages: stages.map((stage) => getStageView(reader, stage)),
  });
}

/** Материал целиком: этапы, дела, публикации и тексты */
export function readMaterial(
  reader: Reader,
  kind: MaterialKind,
  id: string
): Promise<AbstractObject> {
  const readers = { song: readSong, video: readVideo, task: readTaskCard };

  return readers[kind](reader, id);
}
