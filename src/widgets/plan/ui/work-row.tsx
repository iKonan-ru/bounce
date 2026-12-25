import type { ReactNode } from 'react';
import { getPeopleById, useProjectPeople } from '@/entities/project';
import { DoneCheck } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { useWorkRow } from '../hooks/use-work-row';
import type { WorkRowProps } from '../types/plan-row';
import { PlanRow } from './plan-row';

/** Дело или этап в списке: отмечается прямо в строке */
export function WorkRow({
  item,
  projectId,
  canWork,
  showPeople,
  isGrouped,
  onOpen,
}: WorkRowProps): ReactNode {
  const { title, source, isChecked, isLeaving, onDoneChange } =
    useWorkRow(item);
  const peopleById = getPeopleById(useProjectPeople(projectId));
  const people = showPeople
    ? item.assignees.flatMap((id) => peopleById.get(id) ?? [])
    : [];
  const mark = (
    <DoneCheck
      checked={isChecked}
      label={`${title}: готово`}
      disabled={!canWork}
      onDone={onDoneChange}
    />
  );
  const rowClassName = cn('transition-opacity duration-300', {
    'opacity-50': isLeaving,
  });

  return (
    <div className={rowClassName}>
      <PlanRow
        mark={mark}
        title={title}
        source={source}
        due={item.due}
        people={people}
        isDone={isChecked}
        isGrouped={isGrouped}
        onOpen={onOpen}
      />
    </div>
  );
}
