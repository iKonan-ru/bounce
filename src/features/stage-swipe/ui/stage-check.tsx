import type { ReactNode } from 'react';
import { StageStatus, StatusDot } from '@/entities/song';
import { DoneCheck } from '@/shared/ui';
import { useStageStatus } from '../hooks/use-stage-status';
import type { StageTarget } from '../types/stage-swipe';

/** Отметка "готово" в строке этапа, как в плане; снятая возвращает этап в работу. Без прав - светодиод */
export function StageCheck(props: StageTarget): ReactNode {
  const { stage } = props;
  const { canWork, onStatusChange } = useStageStatus(props);

  if (!canWork) {
    return <StatusDot status={stage.status} />;
  }

  const onDone = (isDone: boolean): void => {
    onStatusChange(isDone ? StageStatus.done : StageStatus.in_progress);
  };

  return (
    <DoneCheck
      checked={stage.status === StageStatus.done}
      label={`${stage.title}: готово`}
      disabled={false}
      onDone={onDone}
    />
  );
}
