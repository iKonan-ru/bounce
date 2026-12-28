import type { ReactNode } from 'react';

/** Пропсы окна подтверждения */
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Выбор, от которого зависит действие */
  children?: ReactNode;
  /** Подпись кнопки подтверждения - само действие ("Удалить") */
  confirmLabel: string;
  /** Действие удаляет или отменяет: кнопка красная */
  isDestructive?: boolean;
  /** Действие выполняется: кнопки недоступны */
  isBusy?: boolean;
  /** Подтвердить пока нельзя; отменить - можно */
  isConfirmDisabled?: boolean;
  onConfirm: () => void;
}
