import type { MenuOption } from './menu-select';

/** Пропсы статуса в шапке страницы */
export interface HeaderStatusProps<Value extends string> {
  /** Для экранного диктора: статус чего выбирается */
  label: string;
  value: Value;
  options: readonly MenuOption<Value>[];
  /** Сведения после статуса: темп, формат кадра */
  facts?: readonly string[];
  isBusy?: boolean;
  /** Нет обработчика - статус обычным текстом, без выбора */
  onChange?: ((value: Value) => void) | undefined;
}
