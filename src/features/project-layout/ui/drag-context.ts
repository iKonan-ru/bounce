import { createContext } from 'react';
import type { DragState } from '../types/layout';
import { DragAxis } from '../types/layout';

/** Состояние переноса для проектов и групп внутри области */
export const DragContext = createContext<DragState>({
  axis: DragAxis.Column,
  isDisabled: true,
  drop: null,
  shifts: new Map(),
  landingId: undefined,
});
