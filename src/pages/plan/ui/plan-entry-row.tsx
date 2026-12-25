import { Disc3, Film, Megaphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { getPeopleById, useProjectPeople } from '@/entities/project';
import { PlanRow, WorkRow } from '@/widgets/plan';
import { PostSwipe } from '@/widgets/posts';
import type { PlanEntryRowProps } from '../types/plan';

/** Строка раздела: дело и этап отмечаются, у публикации вместо кружка рупор - у неё свои статусы */
export function PlanEntryRow({
  entry,
  projectId,
  canWork,
  showPeople,
  onOpen,
}: PlanEntryRowProps): ReactNode {
  const peopleById = getPeopleById(useProjectPeople(projectId));
  const onRowOpen = (): void => {
    onOpen(entry.id);
  };

  if (entry.kind === 'work') {
    return (
      <WorkRow
        item={entry.item}
        projectId={projectId}
        canWork={canWork}
        showPeople={showPeople}
        isGrouped
        onOpen={onRowOpen}
      />
    );
  }

  const isVideo = entry.kind === 'video';
  const sourceTitle = isVideo ? entry.videoTitle : entry.songTitle;
  const source = sourceTitle
    ? { icon: isVideo ? Film : Disc3, title: sourceTitle }
    : undefined;
  const people = showPeople
    ? entry.assignees.flatMap((id) => peopleById.get(id) ?? [])
    : [];
  const mark = (
    <span
      role="img"
      aria-label="Публикация"
      className="flex size-6 shrink-0 items-center justify-center text-dim"
    >
      <Megaphone className="size-4" />
    </span>
  );
  const row = (
    <PlanRow
      mark={mark}
      title={entry.post.title}
      source={source}
      due={entry.due}
      people={people}
      isDone={entry.isDone}
      isGrouped
      onOpen={onRowOpen}
    />
  );

  return isVideo ? (
    <PostSwipe post={entry.post} isVideo>
      {row}
    </PostSwipe>
  ) : (
    <PostSwipe post={entry.post}>{row}</PostSwipe>
  );
}
