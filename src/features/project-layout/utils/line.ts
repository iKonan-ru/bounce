import {
  COLUMN_LINE_CLASS_NAME,
  ROW_LINE_CLASS_NAME,
} from '../constants/layout';
import { DragAxis, DropSide } from '../types/layout';

/** Линия на месте, куда встанет схваченный: посередине промежутка (--gap) */
export function getLineClassName(
  axis: DragAxis,
  side: DropSide | undefined
): string {
  if (side === undefined || side === DropSide.Into) {
    return '';
  }

  const isBefore = side === DropSide.Before;

  if (axis === DragAxis.Row) {
    return `${ROW_LINE_CLASS_NAME} ${
      isBefore
        ? 'after:-left-[calc(var(--gap)/2+1.5px)]'
        : 'after:-right-[calc(var(--gap)/2+1.5px)]'
    }`;
  }

  return `${COLUMN_LINE_CLASS_NAME} ${
    isBefore
      ? 'after:-top-[calc(var(--gap)/2+1.5px)]'
      : 'after:-bottom-[calc(var(--gap)/2+1.5px)]'
  }`;
}
