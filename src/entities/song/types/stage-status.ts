import type { StageStatus } from './song';

/** Пропсы светодиода статуса */
export interface StatusDotProps {
  status: StageStatus;
  className?: string;
}

/** Пропсы выбора статуса этапа */
export interface StageStatusPickerProps {
  value: StageStatus;
  onChange: (status: StageStatus) => void;
  /** Только показать статус, без выбора */
  readOnly?: boolean;
}

/** Пропсы сведений под названием этапа */
export interface StageRowDetailsProps {
  status: StageStatus;
  /** Подэтапы и срок одной строкой; нет - пусто */
  text: string;
  isLate: boolean;
}
