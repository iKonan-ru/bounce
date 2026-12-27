import type { ReactNode } from 'react';
import { MenuSelect } from '@/shared/ui';
import { STAGE_STATUS_LABEL, STAGE_STATUSES } from '../constants/statuses';
import type { StageStatusPickerProps } from '../types/stage-status';
import { StatusDot } from './status-dot';

const STAGE_STATUS_OPTIONS = STAGE_STATUSES.map((status) => ({
  value: status,
  label: STAGE_STATUS_LABEL[status],
  icon: <StatusDot status={status} />,
}));

/** Выбор статуса этапа: кнопка со светодиодом, по нажатию - список */
export function StageStatusPicker({
  value,
  onChange,
  readOnly,
}: StageStatusPickerProps): ReactNode {
  return (
    <MenuSelect
      label="Статус"
      value={value}
      options={STAGE_STATUS_OPTIONS}
      isReadOnly={readOnly}
      onChange={onChange}
    />
  );
}
