import type {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  ReactNode,
  RefObject,
} from 'react';
import type { Task } from '@/entities/task';
import type { MenuOption } from '@/shared/types';

/** Пропсы окна нового дела */
export interface NewTaskDialogProps {
  projectId: string;
  /** К чему относится сначала: на странице песни или видео - к ним */
  media?: Pick<Task, 'song' | 'video'>;
  onClose: () => void;
  onCreated?: (task: Task) => void;
}

/** Пропсы кнопки срока */
export interface DueChipProps {
  label: string;
  isChosen: boolean;
  onClick: () => void;
}

/** Состояние и действия окна нового дела */
export interface UseNewTaskDialogResult {
  title: string;
  inputRef: RefObject<HTMLInputElement | null>;
  mentionsMenu: ReactNode;
  isToday: boolean;
  isTomorrow: boolean;
  /** Выбран день в календаре, а не "сегодня" или "завтра" */
  isCustomDate: boolean;
  /** Выбранный день для календаря */
  customDay: Date | undefined;
  /** Подпись кнопки даты: выбранный день или "Дата" */
  dateLabel: string;
  isWithoutDue: boolean;
  isDatePickerOpen: boolean;
  setIsDatePickerOpen: (isOpen: boolean) => void;
  assignees: string[];
  setAssignees: (ids: string[]) => void;
  mediaValue: string;
  setMediaValue: (value: string) => void;
  mediaOptions: MenuOption<string>[];
  hasMedia: boolean;
  isPending: boolean;
  isSubmitDisabled: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onTitleChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onTitleSelect: () => void;
  onTitleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onTodayClick: () => void;
  onTomorrowClick: () => void;
  onNoDueClick: () => void;
  onDateSelect: (date: Date | undefined) => void;
  onSubmit: (event: FormEvent) => void;
}
