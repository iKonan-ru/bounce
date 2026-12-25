import { Disc3, Film, ListChecks } from 'lucide-react';
import { DAY_WORD } from '@/shared/constants';
import { Bucket } from '@/shared/types';
import { getDateLabel, getWeekdayLabel } from '@/shared/utils';
import type { PlanItem } from '../types/plan';
import { PlanItemKind } from '../types/plan';
import type { PlanSource } from '../types/plan-row';

/** К чему относится дело или этап; дело всего проекта - ни к чему */
export function getPlanItemSource(item: PlanItem): PlanSource | undefined {
  switch (item.kind) {
    case PlanItemKind.Stage:
      return { icon: Disc3, title: item.song.title };
    case PlanItemKind.VideoStage:
      return { icon: Film, title: item.video.title };
    case PlanItemKind.TaskStage:
      return {
        icon: ListChecks,
        title: item.stage.expand?.project_task?.title ?? 'Задачи',
      };
    default:
      return item.mediaTitle
        ? { icon: item.task.video ? Film : Disc3, title: item.mediaTitle }
        : undefined;
  }
}

/** Срок в строке: ближайшие дни словом, неделя - с днём недели, остальное - датой */
export function getPlanDateLabel(due: string, bucket: Bucket): string {
  const date =
    bucket === Bucket.Week ? getWeekdayLabel(due) : getDateLabel(due);

  return DAY_WORD[bucket] ?? date;
}
