import { CalendarCheck, Disc3, Megaphone } from 'lucide-react';
import type { Song } from '@/entities/song';
import { getPublicationTimeLabel } from '@/entities/video-post';
import { getIsoDayKey } from '@/shared/utils';
import type { PlanEntry } from '@/widgets/plan';
import { getPlanItemSource, PlanItemKind } from '@/widgets/plan';
import type { Deadline } from '../types/deadline';

/** Что это и к чему относится; дело всего проекта - ни к чему */
function getNote(kind: string, source: string | undefined): string {
  return source ? `${kind} · ${source}` : kind;
}

/** Название, значок и подпись дела, этапа или публикации */
function getEntryLook(
  entry: PlanEntry
): Pick<Deadline, 'title' | 'icon' | 'note' | 'time'> {
  if (entry.kind === 'video') {
    return {
      title: entry.post.title,
      icon: Megaphone,
      note: getNote('Публикация', entry.videoTitle),
      time: getPublicationTimeLabel(entry.post),
    };
  }

  if (entry.kind === 'music') {
    return {
      title: entry.post.title,
      icon: Megaphone,
      note: getNote('Публикация', entry.songTitle),
      time: '',
    };
  }

  const { item } = entry;
  const source = getPlanItemSource(item);

  if (item.kind === PlanItemKind.Task) {
    return {
      title: item.task.title,
      icon: CalendarCheck,
      note: getNote('Дело', source?.title),
      time: '',
    };
  }

  return {
    title: item.stage.title,
    icon: source?.icon ?? CalendarCheck,
    note: getNote('Этап', source?.title),
    time: '',
  };
}

/** Сроки несделанного из раздела "Дела": сделанное из календаря уходит */
export function getPlanDeadlines(
  entries: readonly PlanEntry[],
  today: string
): Deadline[] {
  return entries
    .filter((entry) => entry.due && !entry.isDone)
    .map((entry) => {
      const day = getIsoDayKey(entry.due);

      return {
        ...getEntryLook(entry),
        id: entry.id,
        target: {
          kind: 'plan',
          recordId: entry.id.slice(entry.id.lastIndexOf(':') + 1),
        },
        day,
        assignees: entry.assignees,
        isOverdue: day < today,
      };
    });
}

/** Даты релизов песен; вышедшие тоже остаются */
export function getReleaseDeadlines(songs: readonly Song[]): Deadline[] {
  return songs
    .filter((song) => song.target_release)
    .map((song) => ({
      id: `release:${song.id}`,
      target: { kind: 'song', songId: song.id },
      day: getIsoDayKey(song.target_release),
      time: '',
      title: song.title,
      icon: Disc3,
      note: 'Релиз песни',
      assignees: [],
      isOverdue: false,
    }));
}
