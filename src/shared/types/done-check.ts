/** Пропсы отметки "сделано" */
export interface DoneCheckProps {
  checked: boolean;
  /** Подпись отметки для экранного диктора */
  label: string;
  /** Отмечать нельзя: вместо кружка - DoneMark */
  disabled: boolean;
  /** Отметку поставили (true) или сняли (false) */
  onDone: (isDone: boolean) => void;
  className?: string;
}

/** Пропсы отметки "сделано" только для просмотра */
export interface DoneMarkProps {
  checked: boolean;
}
