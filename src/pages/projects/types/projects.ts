import type { ChangeEvent, FormEvent } from 'react';
import type {
  MemberRole,
  UseProjectLayoutResult,
  Roles,
  ProjectDirection,
} from '@/entities/project';

/** Состояние страницы проектов */
export interface UseProjectsPageResult {
  projectLayout: UseProjectLayoutResult;
  isEmpty: boolean;
  canCreate: boolean;
  /** Открыто окно нового проекта */
  isCreateOpen: boolean;
  onCreateClick: () => void;
  onCreateOpenChange: (isOpen: boolean) => void;
}

/** Пропсы окна нового проекта */
export interface NewProjectDialogProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/** Состояние формы нового проекта */
export interface UseNewProjectDialogResult {
  isReleaseEnabled: boolean;
  onReleaseChange: (checked: boolean | 'indeterminate') => void;
  /** Владелец нового проекта - текущий пользователь; без входа - нет */
  ownerId: string | undefined;
  name: string;
  directions: ProjectDirection[];
  setDirections: (directions: ProjectDirection[]) => void;
  roles: Roles;
  onRoleChange: (userId: string, role: MemberRole | null) => void;
  isCreating: boolean;
  isSubmitDisabled: boolean;
  onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => void;
  onCancelClick: () => void;
}
