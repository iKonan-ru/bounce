import type { User } from '@/entities/user';
import type { MenuOption } from '@/shared/types';

/** Пропсы окна блокировки или удаления учётной записи */
export interface AccountDialogProps {
  user: User;
  /** Удаление; иначе - блокировка */
  isRemoval: boolean;
  onClose: () => void;
}

/** Проект человека с выбранным решением */
export interface ProjectChoiceView {
  id: string;
  name: string;
  value: string;
  options: MenuOption<string>[];
}

/** Пропсы проекта в окне */
export interface AccountProjectProps {
  project: ProjectChoiceView;
  isBusy: boolean;
  onChange: (projectId: string, value: string) => void;
}

/** Результат хука окна блокировки или удаления */
export interface UseAccountDialogResult {
  title: string;
  description: string;
  confirmLabel: string;
  projects: ProjectChoiceView[];
  /** Почему продолжить нельзя */
  refusal: string;
  isLoading: boolean;
  isBusy: boolean;
  isConfirmDisabled: boolean;
  shouldDeleteNotes: boolean;
  onNotesChange: (shouldDelete: boolean) => void;
  onProjectChange: (projectId: string, value: string) => void;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => void;
}
