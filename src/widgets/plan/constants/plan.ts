import { SongStatus } from '@/entities/song';
import { BUCKETS } from '@/shared/constants';
import { Bucket } from '@/shared/types';

/** Статусы песни, этапы которой попадают в план: в работе или ещё не начата */
export const PLAN_SONG_STATUSES: ReadonlySet<SongStatus> = new Set([
  SongStatus.active,
  SongStatus.not_started,
]);

/** Группы сроков раздела "Дела": завтрашнее - вместе с остальной неделей */
export const PLAN_BUCKETS: readonly Bucket[] = BUCKETS.filter(
  (bucket) => bucket !== Bucket.Tomorrow
);
