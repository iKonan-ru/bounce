import type { PointerEvent } from 'react';
import type { PointerSensorOptions } from '@dnd-kit/core';
import { PointerSensor } from '@dnd-kit/core';

/**
 * Перетаскивание левой кнопкой мыши
 *
 * MouseSensor не подходит: меню проекта в боковой панели отменяет pointerdown, и mousedown браузер
 * уже не присылает. Палец - отдельно, с удержанием, иначе не прокрутить страницу
 */
export class LeftButtonSensor extends PointerSensor {
  static override activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (
        { nativeEvent }: PointerEvent,
        { onActivation }: PointerSensorOptions
      ): boolean => {
        const isLeftButton =
          nativeEvent.pointerType !== 'touch' &&
          nativeEvent.isPrimary &&
          nativeEvent.button === 0;

        if (isLeftButton) {
          onActivation?.({ event: nativeEvent });
        }

        return isLeftButton;
      },
    },
  ];
}
