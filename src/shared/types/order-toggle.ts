import type { RefObject } from 'react';

/** Пропсы кнопки режима порядка */
export interface OrderToggleProps {
  isOrdering: boolean;
  toggleRef: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
}
