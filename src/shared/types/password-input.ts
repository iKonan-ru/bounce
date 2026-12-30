import type { ComponentProps } from 'react';

/** Пропсы скрытого поля */
export interface PasswordInputProps extends Omit<
  ComponentProps<'input'>,
  'type'
> {
  /** Что скрыто, для подписи кнопки: "Показать ключ" */
  secretName?: string;
}
