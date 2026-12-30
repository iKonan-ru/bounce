// Записи PocketBase в том виде, в каком их читает модель: имена вместо id, подписи вместо кодов,
// ссылка на страницу Bounce. Пустые поля не передаются.
import type { Note } from '@/entities/note';
import type { Post } from '@/entities/post';
import {
  getOffsetLabel,
  getPostDate,
  POST_STATUS_LABEL,
} from '@/entities/post';
import type { Project } from '@/entities/project';
import {
  DIRECTION_LABELS,
  getProjectRole,
  MEMBER_ROLES,
  ProjectDirection,
  ProjectRole,
  ROLE_LABEL,
} from '@/entities/project';
import type { ProjectTask, TaskStage } from '@/entities/project-task';
import { TASK_STATUS_OPTIONS } from '@/entities/project-task';
import { getLinkMeta, getProjectLinks } from '@/entities/service';
import type { Song, SongStage, SongWithStages } from '@/entities/song';
import {
  CLOSED_STAGE_STATUSES,
  getOrderedStages,
  getSongForDisplay,
  SONG_STATUS_LABEL,
  STAGE_STATUS_LABEL,
} from '@/entities/song';
import type { Task } from '@/entities/task';
import type { Video, VideoStage } from '@/entities/video';
import { VIDEO_STATUS_OPTIONS } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import { getPublicationDay } from '@/entities/video-post';
import type { AbstractObject } from '@/shared/types';
import { MentionPartKind } from '@/shared/types';
import {
  getDisplayFileName,
  getField,
  getIsoDayKey,
  splitMentions,
} from '@/shared/utils';
import type { PlanEntry } from '@/widgets/plan';
import { getPlanItemSource, PlanItemKind } from '@/widgets/plan';
import type { MaterialKind, Reader } from '../types/mcp';

/** Этап любого материала */
type Stage = SongStage | VideoStage | TaskStage;

/** Убрать пустое: модели незачем читать поля без значений */
export function compact(fields: AbstractObject): AbstractObject {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => {
      const isEmptyList = Array.isArray(value) && value.length === 0;

      return (
        value !== undefined && value !== null && value !== '' && !isEmptyList
      );
    })
  );
}

/** Страница проекта на сайте */
export function getUrl(
  reader: Reader,
  projectId: string,
  path: string
): string {
  return `${reader.siteUrl}/p/${projectId}/${path}`;
}

/** Имена людей; удалённых сервер не показывает */
function getNames(reader: Reader, ids: readonly string[]): string[] {
  return ids.flatMap((id) => reader.names.get(id) ?? []);
}

/** Имя автора */
function getAuthor(reader: Reader, id: string): string {
  return reader.names.get(id) ?? '';
}

/** Текст с именами вместо логинов в упоминаниях */
export function getReadableText(reader: Reader, text: string): string {
  return splitMentions(text)
    .map((part) => {
      if (part.kind === MentionPartKind.Text) {
        return part.text;
      }

      const login = `@${part.username}`;
      const name = reader.names.get(login);

      return name ? `@${name}` : login;
    })
    .join('');
}

/** Выпуск музыки включён: без него сроков релиза и публикаций песен в проекте не видно */
export function checkHasRelease(project: Project): boolean {
  return (
    project.directions.includes(ProjectDirection.music) &&
    project.music_release_enabled
  );
}

/** Проект: разделы, люди и ссылки */
export function getProjectView(
  reader: Reader,
  project: Project
): AbstractObject {
  const people = [project.owner, ...getMemberIds(project)];
  const role = getProjectRole(project, reader.userId);

  return compact({
    id: project.id,
    name: project.name,
    sections: project.directions.map(
      (direction) => DIRECTION_LABELS[direction]
    ),
    has_calendar: project.calendar_enabled,
    my_role: role ? ROLE_LABEL[role] : '',
    people: people.flatMap((id) => {
      const personRole = getProjectRole(project, id);
      const name = getAuthor(reader, id);

      return name && personRole ? [{ name, role: ROLE_LABEL[personRole] }] : [];
    }),
    links: getProjectLinks(project).map((link) => ({
      name: getLinkMeta(link)?.label,
      url: link.url,
    })),
    url: `${reader.siteUrl}/p/${project.id}`,
  });
}

/** Участники проекта, кроме владельца */
function getMemberIds(project: Project): string[] {
  const lists: Record<string, string[]> = {
    [ProjectRole.Editor]: project.editors,
    [ProjectRole.Contributor]: project.contributors,
    [ProjectRole.Commenter]: project.commenters,
    [ProjectRole.Viewer]: project.viewers,
  };

  return MEMBER_ROLES.flatMap((role) => lists[role] ?? []);
}

/** Этап с чек-листом */
export function getStageView(reader: Reader, stage: Stage): AbstractObject {
  return compact({
    title: stage.title,
    status: STAGE_STATUS_LABEL[stage.status],
    deadline: getIsoDayKey(stage.deadline),
    assignees: getNames(reader, stage.assignees),
    checklist: (stage.substeps ?? []).map(({ title, done }) => ({
      title,
      done,
    })),
  });
}

/** Ход работы: сколько этапов закрыто и какой сейчас в работе */
function getProgress(stages: readonly Stage[]): AbstractObject {
  const closed = stages.filter((stage) =>
    CLOSED_STAGE_STATUSES.has(stage.status)
  );
  const current = stages.filter((stage) => stage.status === 'in_progress');

  return {
    stages_done: `${closed.length} из ${stages.length}`,
    in_progress: current.map((stage) => stage.title),
  };
}

/** Подпись статуса из списка выбора */
function getOptionLabel(
  options: readonly { value: string; label: string }[],
  status: string
): string {
  return options.find((option) => option.value === status)?.label ?? status;
}

/** Общие поля материала */
function getMaterialBase(
  reader: Reader,
  kind: MaterialKind,
  material: Song | Video | ProjectTask
): AbstractObject {
  const paths = { song: 'songs', video: 'videos', task: 'tasks' };

  return {
    kind,
    id: material.id,
    title: material.title,
    project: reader.projects.get(material.project)?.name,
    project_id: material.project,
    url: getUrl(reader, material.project, `${paths[kind]}/${material.id}`),
  };
}

/** Песня в списке */
export function getSongView(
  reader: Reader,
  record: SongWithStages
): AbstractObject {
  const project = reader.projects.get(record.project);
  const song = getSongForDisplay(
    record,
    project ? checkHasRelease(project) : false
  );

  return compact({
    ...getMaterialBase(reader, 'song', song),
    status: SONG_STATUS_LABEL[song.status],
    key: song.key,
    bpm: song.bpm || undefined,
    release_date: getIsoDayKey(song.target_release),
    release_link: song.bandlink,
    ...getProgress(getOrderedStages(song)),
  });
}

/** Видео в списке */
export function getVideoView(reader: Reader, video: Video): AbstractObject {
  return compact({
    ...getMaterialBase(reader, 'video', video),
    status: getOptionLabel(VIDEO_STATUS_OPTIONS, video.status),
    aspect: video.aspect,
    ...getProgress(video.expand?.video_stages_via_video ?? []),
  });
}

/** Карточка задачи в списке */
export function getTaskCardView(
  reader: Reader,
  card: ProjectTask,
  stages: readonly TaskStage[]
): AbstractObject {
  return compact({
    ...getMaterialBase(reader, 'task', card),
    status: getOptionLabel(TASK_STATUS_OPTIONS, card.status),
    ...getProgress(stages),
  });
}

/** Публикация песни */
export function getPostView(
  reader: Reader,
  post: Post,
  songs: readonly Song[]
): AbstractObject {
  return compact({
    title: post.title,
    text: post.text,
    status: POST_STATUS_LABEL[post.status],
    date: getIsoDayKey(getPostDate(post, songs)),
    relative_date: post.anchor === 'release' ? getOffsetLabel(post.offset) : '',
    platforms: post.platforms ?? [],
    assignees: getNames(reader, post.assignees),
  });
}

/** Публикация видео */
export function getVideoPostView(
  reader: Reader,
  post: VideoPost
): AbstractObject {
  const project = reader.projects.get(post.project);
  const account = project?.links?.find((link) => link.id === post.account);

  return compact({
    title: post.title,
    text: post.text,
    status: POST_STATUS_LABEL[post.status],
    date: getIsoDayKey(getPublicationDay(post)),
    time: post.time,
    timezone: post.time ? post.timezone : '',
    account: account ? getLinkMeta(account)?.label : '',
    link: post.url,
    assignees: getNames(reader, post.assignees ? [post.assignees] : []),
  });
}

/** Дело материала */
export function getTaskView(reader: Reader, task: Task): AbstractObject {
  return compact({
    title: getReadableText(reader, task.title),
    done: task.done,
    due: getIsoDayKey(task.due),
    assignees: getNames(reader, task.assignees),
  });
}

/** Название, вид и материал пункта "Дел" */
function getEntrySubject(entry: PlanEntry): AbstractObject {
  if (entry.kind === 'music') {
    return {
      kind: 'публикация',
      title: entry.post.title,
      status: POST_STATUS_LABEL[entry.post.status],
      material: entry.songTitle,
    };
  }

  if (entry.kind === 'video') {
    return {
      kind: 'публикация',
      title: entry.post.title,
      status: POST_STATUS_LABEL[entry.post.status],
      material: entry.videoTitle,
    };
  }

  const { item } = entry;
  const material = getPlanItemSource(item)?.title;

  if (item.kind === PlanItemKind.Task) {
    return { kind: 'дело', title: item.task.title, material };
  }

  return {
    kind: 'этап',
    title: item.stage.title,
    status: STAGE_STATUS_LABEL[item.stage.status],
    material,
  };
}

/** Пункт раздела "Дела" */
export function getEntryView(
  reader: Reader,
  project: Project,
  entry: PlanEntry
): AbstractObject {
  const subject = getEntrySubject(entry);

  return compact({
    ...subject,
    title: getReadableText(reader, String(subject.title)),
    due: getIsoDayKey(entry.due),
    done: entry.isDone || undefined,
    assignees: getNames(reader, entry.assignees),
    project: project.name,
    url: getUrl(reader, project.id, 'plan'),
  });
}

/** Страница, где лежит заметка - как в уведомлениях (pb_hooks/lib/push.js) */
function getNotePath(note: Note): string {
  if (note.song) {
    const stage = note.stage ? `/stages/${note.stage}` : '';

    return `songs/${note.song}${stage}`;
  }

  if (note.video) {
    const stage = note.video_stage ? `/stages/${note.video_stage}` : '';

    return `videos/${note.video}${stage}`;
  }

  if (note.other_stage) {
    return `tasks/stages/${note.other_stage}`;
  }

  return note.project_task ? `tasks/${note.project_task}` : 'notes';
}

/** Имена документов заметки */
function getFileNames(note: Note): string[] {
  return note.files.map(
    (file, index) => note.file_info?.[index]?.name ?? getDisplayFileName(file)
  );
}

/** Имена аудио заметки */
function getAudioNames(note: Note): string[] {
  return note.audio.map(
    (file, index) => note.audio_names?.[index] || getDisplayFileName(file)
  );
}

/** Заметка: где лежит, что написано и что приложено */
export function getNoteView(reader: Reader, note: Note): AbstractObject {
  const { expand } = note;
  const material = expand?.song ?? expand?.video ?? expand?.project_task;
  const stage = expand?.stage ?? expand?.video_stage ?? expand?.other_stage;

  return compact({
    id: note.id,
    author: getAuthor(reader, note.author),
    created: note.created,
    project: reader.projects.get(note.project)?.name,
    material: getField(material, 'title'),
    stage: getField(stage, 'title'),
    text: getReadableText(reader, note.text),
    audio: getAudioNames(note),
    images: note.images.length > 0 ? note.images.length : undefined,
    documents: getFileNames(note),
    url: getUrl(reader, note.project, `${getNotePath(note)}#note-${note.id}`),
  });
}
