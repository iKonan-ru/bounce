import type { ComponentProps } from 'react';
import type { Button } from '../ui/kit/button';

/** Пропсы кнопки, которая показывает выбранное и открывает выбор */
export interface SelectButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'variant' | 'size' | 'asChild'
> {
  /** Значение-пустышка ("Никто", "Без срока") - приглушённым цветом */
  isDim?: boolean | undefined;
  /** Стрелки нет, когда выбрать нельзя: остаётся просто значение */
  hasChevron?: boolean;
}
