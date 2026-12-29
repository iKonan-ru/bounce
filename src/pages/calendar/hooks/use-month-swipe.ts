import type { MouseEvent, PointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AXIS_THRESHOLD, HORIZONTAL_RATIO } from '@/shared/constants';
import {
  MONTH_FLICK_SPEED,
  MONTH_SETTLE_MS,
  MONTH_SWIPE_RATIO,
} from '../constants/month-swipe';
import type {
  MonthDrag,
  MonthSwipeOptions,
  MonthSwipeStart,
  UseMonthSwipeResult,
} from '../types/month-swipe';

/**
 * Листание месяцев пальцем: сетка едет за ним, влево - следующий месяц, вправо - предыдущий
 *
 * Короткий жест возвращает месяц на место. Прокрутку страницы вверх и вниз жест не перехватывает
 */
export function useMonthSwipe({
  month,
  isEnabled,
  onMonthShift,
}: MonthSwipeOptions): UseMonthSwipeResult {
  const start = useRef<MonthSwipeStart | null>(null);
  const suppressClick = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const [state, setState] = useState<MonthDrag | null>(null);
  const drag = state?.month === month ? state : null;

  // открылся другой месяц: сдвиг прежнего забыт, иначе он ожил бы при возвращении
  if (state && !drag) {
    setState(null);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Доехать до соседнего месяца или вернуться (0) и только потом сменить его */
  const settle = (offset: number, count: number): void => {
    start.current = null;
    setState({ month, offset, isSettling: true });
    timer.current = window.setTimeout(() => {
      if (count === 0) {
        setState(null);
      } else {
        onMonthShift(count);
      }
    }, MONTH_SETTLE_MS);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    suppressClick.current = false;
    const canStart =
      isEnabled &&
      event.pointerType === 'touch' &&
      event.isPrimary &&
      !drag?.isSettling;

    start.current = canStart
      ? {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          time: event.timeStamp,
          isHorizontal: false,
        }
      : null;
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const from = start.current;

    if (!from || from.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;

    if (!from.isHorizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_THRESHOLD) {
        return;
      }

      if (Math.abs(dx) <= Math.abs(dy) * HORIZONTAL_RATIO) {
        start.current = null;

        return;
      }

      from.isHorizontal = true;
      // палец отпустят над днём: это не нажатие
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    setState({ month, offset: dx, isSettling: false });
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const from = start.current;

    if (!from || from.id !== event.pointerId) {
      return;
    }

    if (!from.isHorizontal) {
      start.current = null;

      return;
    }

    const dx = event.clientX - from.x;
    const width = event.currentTarget.offsetWidth;
    const speed = Math.abs(dx) / Math.max(1, event.timeStamp - from.time);
    const isEnough =
      Math.abs(dx) >= width * MONTH_SWIPE_RATIO || speed >= MONTH_FLICK_SPEED;

    if (!isEnough) {
      settle(0, 0);

      return;
    }

    settle(dx < 0 ? -width : width, dx < 0 ? 1 : -1);
  };

  const onPointerCancel = (): void => {
    if (start.current?.isHorizontal) {
      settle(0, 0);
    }

    start.current = null;
  };

  const onClickCapture = (event: MouseEvent<HTMLDivElement>): void => {
    if (suppressClick.current && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    }
  };

  return {
    isMoving: Boolean(drag),
    isSettling: Boolean(drag?.isSettling),
    style: drag ? { transform: `translateX(${drag.offset}px)` } : undefined,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClickCapture,
  };
}
