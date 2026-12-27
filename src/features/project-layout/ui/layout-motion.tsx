import type { ReactNode } from 'react';
import { Component } from 'react';
import type { LayoutMotionProps, Point } from '../types/layout';
import { playMoves, readPositions } from '../utils/motion';

/**
 * Проекты и группы переезжают на новые места плавно, откуда бы ни пришла новая раскладка
 *
 * Класс, а не хук: прежние места нужно прочитать прямо перед обновлением страницы, а это умеет
 * только getSnapshotBeforeUpdate
 */
export class LayoutMotion extends Component<LayoutMotionProps> {
  override getSnapshotBeforeUpdate(
    previous: LayoutMotionProps
  ): Map<string, Point> | null {
    const { motionKey, rootRef } = this.props;

    return previous.motionKey !== motionKey && rootRef.current
      ? readPositions(rootRef.current)
      : null;
  }

  override componentDidUpdate(
    _previous: LayoutMotionProps,
    _state: unknown,
    before: Map<string, Point> | null
  ): void {
    const { rootRef } = this.props;

    if (before && rootRef.current) {
      playMoves(rootRef.current, before);
    }
  }

  override render(): ReactNode {
    return this.props.children;
  }
}
