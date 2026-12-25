import type { ReactNode } from 'react';
import { cn } from '@/shared/utils';
import { TEXT_CLASS } from '../constants/status';
import { STAGE_STATUS_LABEL } from '../constants/statuses';
import type { StageRowDetailsProps } from '../types/stage-status';

/** Сведения под названием этапа: подэтапы и срок; на телефоне перед ними - статус */
export function StageRowDetails({
  status,
  text,
  isLate,
}: StageRowDetailsProps): ReactNode {
  const className = cn('block truncate text-xs', {
    'sm:hidden': !text,
    'text-led-red': isLate,
    'text-dim': !isLate,
  });
  const statusClassName = cn('sm:hidden', TEXT_CLASS[status]);

  return (
    <span className={className}>
      <span className={statusClassName}>{STAGE_STATUS_LABEL[status]}</span>
      {text && <span className="text-dim sm:hidden"> · </span>}
      {text}
    </span>
  );
}
