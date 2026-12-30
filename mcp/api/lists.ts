import type { CalendarEvent } from '@/entities/event';
import {
  addDays,
  getDaysBetween,
  getDeviceTimezone,
  getOccurrencesByDay,
  getRepeatLabel,
} from '@/entities/event';
import type { Note } from '@/entities/note';
import { NOTE_EXPAND } from '@/entities/note';
import type { Post } from '@/entities/post';
import type { Task } from '@/entities/task';
import type { VideoPost } from '@/entities/video-post';
import { Collections, getCollection } from '@/shared/api';
import { DAY_MS } from '@/shared/constants';
import type { AbstractObject } from '@/shared/types';
import { convertToPbDateTime, getDayKey } from '@/shared/utils';
import { getPlanEntries } from '@/widgets/plan';
import {
  CALENDAR_DAYS,
  CALENDAR_DAYS_MAX,
  DONE_DAYS,
  FOUND_MAX,
  NOTES_DEFAULT,
  SHARED_NOTES,
  SNIPPET_RADIUS,
} from '../constants/records';
import type { MaterialKind, Reader } from '../types/mcp';
import {
  checkHasRelease,
  compact,
  getEntryView,
  getNoteView,
  getReadableText,
  getUrl,
} from '../utils/views';
import { getWords, getWordsFilter } from '../utils/words';
import { readSongs, readTaskStages, readVideos } from './materials';
import { getProjectCondition, pickProjects } from './reader';

/** Что показать из "Дел" */
interface TodoQuery {
  projectId?: string | undefined;
  isMine?: boolean | undefined;
  hasDone?: boolean | undefined;
}

/** Раздел "Дела": дела, начатые и назначенные этапы и публикации, по сроку */
export async function listTodos(
  reader: Reader,
  { projectId, isMine, hasDone }: TodoQuery
): Promise<AbstractObject[]> {
  const projects = pickProjects(reader, projectId);
  const condition = getProjectCondition(reader, projectId);
  const since = convertToPbDateTime(new Date(Date.now() - DONE_DAYS * DAY_MS));
  const taskCondition = hasDone
    ? reader.client.filter('(done = false || done_at >= {:since})', { since })
    : 'done = false';
  const [tasks, songs, posts, videos, videoPosts, taskStages] =
    await Promise.all([
      getCollection(reader.client, Collections.Tasks).getFullList<Task>({
        filter: `${condition} && ${taskCondition}`,
        sort: 'created',
      }),
      readSongs(reader, projectId),
      getCollection(reader.client, Collections.Posts).getFullList<Post>({
        filter: condition,
      }),
      readVideos(reader, projectId),
      getCollection(
        reader.client,
        Collections.VideoPosts
      ).getFullList<VideoPost>({ filter: condition }),
      readTaskStages(reader, projectId),
    ]);
  const checkIsOf =
    (id: string) =>
    (record: { project: string }): boolean =>
      record.project === id;

  return projects
    .flatMap((project) => {
      const isOwn = checkIsOf(project.id);
      const entries = getPlanEntries(
        {
          project,
          tasks: tasks.filter(isOwn),
          songs: songs.filter(isOwn),
          posts: posts.filter(isOwn),
          videos: videos.filter(isOwn),
          videoPosts: videoPosts.filter(isOwn),
          taskStages: taskStages.filter(isOwn),
        },
        reader.userId
      );

      return entries.map((entry) => ({ entry, project }));
    })
    .filter(({ entry }) => hasDone || !entry.isDone)
    .filter(({ entry }) => !isMine || entry.assignees.includes(reader.userId))
    .toSorted((first, second) => compareDue(first.entry.due, second.entry.due))
    .map(({ entry, project }) => getEntryView(reader, project, entry));
}

/** По сроку; без срока - в конце */
function compareDue(first: string, second: string): number {
  if (!first || !second) {
    return Number(!first) - Number(!second);
  }

  return first.localeCompare(second);
}

/** События календаря по дням; повторяющееся - отдельной строкой на каждый день */
export async function listEvents(
  reader: Reader,
  projectId?: string,
  from = getDayKey(new Date()),
  to = addDays(from, CALENDAR_DAYS)
): Promise<AbstractObject[]> {
  const length = getDaysBetween(from, to);

  if (length < 0 || length > CALENDAR_DAYS_MAX) {
    throw new Error('Период - не длиннее года, начало раньше конца.');
  }

  const enabledIds = new Set(
    pickProjects(reader, projectId)
      .filter((project) => project.calendar_enabled)
      .map((project) => project.id)
  );
  const events = await getCollection(
    reader.client,
    Collections.Events
  ).getFullList<CalendarEvent>({
    filter: getProjectCondition(reader, projectId),
    sort: 'day',
  });
  const byDay = getOccurrencesByDay(
    events.filter((event) => enabledIds.has(event.project)),
    from,
    to
  );
  // длинное событие стоит в каждом своём дне, а здесь нужно один раз
  const occurrences = new Set(
    [...byDay.keys()].toSorted().flatMap((day) => byDay.get(day) ?? [])
  );

  return [...occurrences].map(({ event, day, endDay, startTime, endTime }) =>
    compact({
      title: event.title,
      text: getReadableText(reader, event.text),
      day,
      end_day: endDay === day ? '' : endDay,
      start_time: startTime,
      end_time: endTime,
      timezone: startTime ? getDeviceTimezone() : '',
      repeat: event.repeat ? getRepeatLabel(event) : '',
      participants: event.everyone
        ? ['все участники проекта']
        : event.participants.flatMap((id) => reader.names.get(id) ?? []),
      project: reader.projects.get(event.project)?.name,
      url: getUrl(
        reader,
        event.project,
        `calendar?view=month&day=${day}&event=${event.id}`
      ),
    })
  );
}

/** Какие заметки показать */
interface NotesQuery {
  projectId?: string | undefined;
  kind?: MaterialKind | undefined;
  materialId?: string | undefined;
  text?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

/** Поле заметки, которое указывает на материал */
const NOTE_FIELD = {
  song: 'song',
  video: 'video',
  task: 'project_task',
} as const satisfies Record<MaterialKind, keyof Note>;

/** Общие заметки, новые первыми; личные и адресные не отдаются даже их автору */
export async function listNotes(
  reader: Reader,
  { projectId, kind, materialId, text, page = 1, limit }: NotesQuery
): Promise<AbstractObject> {
  pickProjects(reader, projectId);
  const conditions = [SHARED_NOTES, getProjectCondition(reader, projectId)];

  if (kind && materialId) {
    conditions.push(
      reader.client.filter(`${NOTE_FIELD[kind]} = {:id}`, { id: materialId })
    );
  }

  if (text) {
    conditions.push(getWordsFilter(reader.client, ['text'], getWords(text)));
  }

  const result = await getCollection(
    reader.client,
    Collections.Notes
  ).getList<Note>(page, limit ?? NOTES_DEFAULT, {
    filter: conditions.join(' && '),
    sort: '-created',
    expand: NOTE_EXPAND,
  });

  return {
    page: result.page,
    pages: result.totalPages,
    total: result.totalItems,
    notes: result.items.map((note) => getNoteView(reader, note)),
  };
}

/** Где искать: вид находки, поля и страница записи */
const SEARCH_PLACES = [
  {
    kind: 'song',
    collection: Collections.Songs,
    fields: ['title', 'lyrics'],
    path: 'songs/',
  },
  {
    kind: 'video',
    collection: Collections.Videos,
    fields: ['title', 'description', 'script'],
    path: 'videos/',
  },
  {
    kind: 'task',
    collection: Collections.ProjectTasks,
    fields: ['title'],
    path: 'tasks/',
  },
  {
    kind: 'дело',
    collection: Collections.Tasks,
    fields: ['title'],
    path: 'plan#',
  },
  {
    kind: 'публикация песни',
    collection: Collections.Posts,
    fields: ['title', 'text'],
    path: 'plan#',
  },
  {
    kind: 'публикация видео',
    collection: Collections.VideoPosts,
    fields: ['title', 'text'],
    path: 'plan#',
  },
  {
    kind: 'событие',
    collection: Collections.Events,
    fields: ['title', 'text'],
    path: 'calendar?event=',
  },
] as const;

/** Запись, найденная поиском */
interface Found {
  [field: string]: string;
  id: string;
  project: string;
  title: string;
}

/** Отрывок вокруг первого найденного слова; нашлось только название - пусто */
function getSnippet(
  record: Found,
  fields: readonly string[],
  words: readonly string[]
): string {
  for (const field of fields.filter((name) => name !== 'title')) {
    const text = record[field] ?? '';
    const index = text.toLowerCase().indexOf((words[0] ?? '').toLowerCase());

    if (index !== -1) {
      const start = Math.max(0, index - SNIPPET_RADIUS);

      return text.slice(start, index + SNIPPET_RADIUS);
    }
  }

  return '';
}

/** Поиск по всем доступным проектам */
export async function search(
  reader: Reader,
  query: string
): Promise<AbstractObject> {
  const words = getWords(query);
  const hidden = {
    [Collections.Posts]: (id: string): boolean => {
      const project = reader.projects.get(id);

      return !project || !checkHasRelease(project);
    },
    [Collections.Events]: (id: string): boolean =>
      !reader.projects.get(id)?.calendar_enabled,
  };
  const [notes, ...places] = await Promise.all([
    listNotes(reader, { text: query, limit: FOUND_MAX }),
    ...SEARCH_PLACES.map(async ({ kind, collection, fields, path }) => {
      const { items } = await reader.client
        .collection<Found>(collection)
        .getList(1, FOUND_MAX, {
          filter: `project != "" && ${getWordsFilter(reader.client, fields, words)}`,
          sort: '-created',
          fields: `id,project,${fields.join(',')}`,
          skipTotal: true,
        });
      const checkIsHidden = Object.entries(hidden).find(
        ([name]) => name === collection
      )?.[1];

      return items
        .filter(({ project }) => reader.projects.has(project))
        .filter(({ project }) => !checkIsHidden?.(project))
        .map((record) =>
          compact({
            kind,
            id: record.id,
            title: getReadableText(reader, record.title),
            snippet: getSnippet(record, fields, words),
            project: reader.projects.get(record.project)?.name,
            project_id: record.project,
            url: getUrl(reader, record.project, `${path}${record.id}`),
          })
        );
    }),
  ]);

  return { found: places.flat(), notes: notes.notes };
}
