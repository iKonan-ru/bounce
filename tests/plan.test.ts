import { describe, expect, it } from 'vitest';
import type { Post } from '@/entities/post';
import type { Project } from '@/entities/project';
import type { TaskStage } from '@/entities/project-task';
import type { SongWithStages } from '@/entities/song';
import type { Task } from '@/entities/task';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import { sortDoneEntries } from '@/pages/plan';
import type { FileNameString, IsoAutoDateString } from '@/shared/api';
import type { PlanData } from '@/widgets/plan';
import { getPlanEntries } from '@/widgets/plan';

/** Минимальные данные разных исходных коллекций, нужные для отбора */
function createData(): PlanData {
  const project: Project = {
    id: 'p1',
    expand: {},
    name: 'Первый',
    avatar: '' as FileNameString,
    links: [],
    created: '' as IsoAutoDateString,
    updated: '' as IsoAutoDateString,
    collectionId: 'projects',
    collectionName: 'projects',
    owner: 'me',
    editors: [],
    contributors: [],
    commenters: [],
    viewers: [],
    uploaders: [],
    directions: ['music', 'video'],
    music_release_enabled: true,
    calendar_enabled: false,
  };
  const task = {
    id: 'same',
    project: project.id,
    title: 'Задача',
    assignees: ['me'],
    due: '',
    done: false,
    done_at: '',
    song: '',
  } as Task;
  const post = {
    id: 'same',
    project: project.id,
    assignees: ['me'],
    anchor: 'date',
    date: '2026-11-01 12:00:00.000Z',
    status: 'idea',
  } as Post;
  const videoPost = {
    id: 'same',
    project: project.id,
    assignees: 'me',
    scheduled_at: '',
    status: 'idea',
  } as VideoPost;

  return {
    project,
    tasks: [task, { ...task, id: 'other', assignees: ['other'] }],
    posts: [post, { ...post, id: 'other', assignees: ['other'] }],
    videoPosts: [videoPost, { ...videoPost, id: 'other', assignees: 'other' }],
    songs: [],
    videos: [],
    taskStages: [],
  };
}

describe('дела проекта', () => {
  it('дело песни и видео называет их, а дело без привязки остаётся общим', () => {
    const data = createData();
    data.posts = [];
    data.videoPosts = [];
    data.songs = [
      { id: 's', title: 'Тихий берег', status: 'active' } as SongWithStages,
    ];
    data.videos = [{ id: 'v', title: 'Ночной город', status: 'done' } as Video];
    data.tasks = [
      { ...data.tasks[0], id: 'song-task', song: 's' } as Task,
      { ...data.tasks[0], id: 'video-task', video: 'v' } as Task,
      { ...data.tasks[0], id: 'project-task' } as Task,
    ];
    const titles = getPlanEntries(data, 'me').map(
      (entry) =>
        entry.kind === 'work' &&
        entry.item.kind === 'task' &&
        entry.item.mediaTitle
    );
    expect(titles).toEqual(['Тихий берег', 'Ночной город', '']);
  });

  it('этапы задач попадают в дела по назначению, сроку и статусу', () => {
    const data = createData();
    data.tasks = [];
    data.posts = [];
    data.videoPosts = [];
    data.project.directions.push('other');
    const stage: TaskStage = {
      collectionId: 'other_stages',
      collectionName: 'other_stages',
      project_task: 'task',
      expand: {},
      created: '' as IsoAutoDateString,
      updated: '' as IsoAutoDateString,
      id: 'other1',
      project: data.project.id,
      title: 'Встреча',
      status: 'not_started',
      deadline: '',
      assignees: [],
      substeps: [],
      position: 0,
    };
    data.taskStages = [
      stage,
      { ...stage, id: 'assigned', assignees: ['me'] },
      { ...stage, id: 'due', deadline: '2026-11-10' },
      { ...stage, id: 'active', status: 'in_progress' },
      { ...stage, id: 'done', status: 'done', deadline: '2026-11-10' },
    ];
    expect(getPlanEntries(data, 'me').map((entry) => entry.id)).toEqual([
      'other-stage:other:assigned',
      'other-stage:other:due',
      'other-stage:other:active',
    ]);
    data.project.directions = ['music'];
    expect(getPlanEntries(data, 'me')).toEqual([]);
  });

  it('содержит чужие записи с исполнителями и не смешивает одинаковые id коллекций', () => {
    const entries = getPlanEntries(createData(), 'me');
    expect(entries).toHaveLength(6);
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(6);
    expect(entries.map((entry) => [entry.kind, entry.assignees])).toEqual([
      ['work', ['me']],
      ['work', ['other']],
      ['music', ['me']],
      ['music', ['other']],
      ['video', ['me']],
      ['video', ['other']],
    ]);
  });

  it('исключает отозванный проект даже при наличии его данных в кэше', () => {
    const data = createData();
    expect(
      getPlanEntries(
        { ...data, project: { ...data.project, owner: 'other' } },
        'me'
      )
    ).toEqual([]);
  });

  it('уважает выключенный музыкальный выпуск и направления', () => {
    const data = createData();
    const getKinds = (patch: Partial<Project>): string[] => [
      ...new Set(
        getPlanEntries(
          { ...data, project: { ...data.project, ...patch } },
          'me'
        ).map((entry) => entry.kind)
      ),
    ];
    expect(getKinds({ music_release_enabled: false })).toEqual([
      'work',
      'video',
    ]);
    expect(getKinds({ directions: ['music'] })).toEqual(['work', 'music']);
    expect(getKinds({ directions: ['other'] })).toEqual(['work']);
  });

  it('сделанное и опубликованное отделено от активного, последнее - сначала', () => {
    const data = createData();
    data.tasks = [
      { ...data.tasks[0], id: 'open' } as Task,
      {
        ...data.tasks[0],
        id: 'old',
        done: true,
        done_at: '2026-10-01 10:00:00.000Z',
      } as Task,
      {
        ...data.tasks[0],
        id: 'new',
        done: true,
        done_at: '2026-12-02 10:00:00.000Z',
      } as Task,
    ];
    data.posts = [{ ...data.posts[0], status: 'published' } as Post];
    data.videoPosts = [];
    const entries = getPlanEntries(data, 'me');
    expect(entries).toHaveLength(4);
    expect(sortDoneEntries(entries).map((entry) => entry.id)).toEqual([
      'task:new',
      'music:same',
      'task:old',
    ]);
  });
});
