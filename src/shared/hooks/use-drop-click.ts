import { useEffect, useRef } from 'react';
import { CLICK_AFTER_DROP_MS, PICK_VIBRATION_MS } from '../constants/sortable';
import type { UseDropClickResult } from '../types/sortable';

/**
 * Перетаскивание за весь элемент: отпускание не должно сработать как нажатие на ссылку внутри
 *
 * dnd-kit сам только останавливает всплытие этого нажатия, а переход по ссылке браузер всё равно
 * делает - поэтому отмена здесь, на window до его обработчика.
 */
export function useDropClick(isEnabled: boolean): UseDropClickResult {
  const dragEndedAt = useRef(0);
  const isDraggingRef = useRef(false);
  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    const onWindowClick = (event: MouseEvent): void => {
      const isJustDropped =
        Date.now() - dragEndedAt.current < CLICK_AFTER_DROP_MS;
      const shouldCancel = isDraggingRef.current || isJustDropped;

      if (shouldCancel) {
        event.preventDefault();
      }
    };
    window.addEventListener('click', onWindowClick, true);

    return () => window.removeEventListener('click', onWindowClick, true);
  }, [isEnabled]);

  const onPick = (): void => {
    isDraggingRef.current = true;

    // на iPhone вибрации нет
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(PICK_VIBRATION_MS);
    }
  };
  const onDrop = (): void => {
    isDraggingRef.current = false;
    dragEndedAt.current = Date.now();
  };

  return { onPick, onDrop };
}
