import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import type { UseCalendarPageResult } from './calendar';

/** Сетка едет за пальцем или доезжает до места */
export interface MonthDrag {
  /** Месяц, который листают: открылся другой - сдвига уже нет */
  month: string;
  offset: number;
  isSettling: boolean;
}

/** Начало жеста */
export interface MonthSwipeStart {
  id: number;
  x: number;
  y: number;
  time: number;
  isHorizontal: boolean;
}

/** Параметры листания */
export interface MonthSwipeOptions extends Pick<
  UseCalendarPageResult,
  'month' | 'onMonthShift'
> {
  isEnabled: boolean;
}

/** Состояние и обработчики листания */
export interface UseMonthSwipeResult {
  /** Соседние месяцы видны: сетка сдвинута */
  isMoving: boolean;
  isSettling: boolean;
  style: CSSProperties | undefined;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: () => void;
  onClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
}
