import type { PropsWithChildren } from 'react';

/** Вариант фильтра: подпись и сколько записей под него подходит */
export interface FilterTab<Value extends string> {
  value: Value;
  label: string;
  count: number;
}

/** Пропсы полосы фильтров; children - кнопка справа от неё */
export interface FilterTabsProps<
  Value extends string,
> extends PropsWithChildren {
  options: readonly FilterTab<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** Фильтр не нажать, например пока меняют порядок */
  isDisabled?: boolean;
}

/** Пропсы кнопки одного фильтра */
export interface FilterTabButtonProps<Value extends string> {
  option: FilterTab<Value>;
  isActive: boolean;
  onSelect: (value: Value) => void;
}
