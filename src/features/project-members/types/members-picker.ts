import type { Roles, MemberRole } from '@/entities/project';
import type { User } from '@/entities/user';
import type { NO_ROLE } from '../constants/members-picker';

/** Пропсы выбора участников проекта */
export interface MembersPickerProps {
  /** Владелец проекта: всегда участник, его не снять */
  ownerId: string;
  value: Roles;
  /** Новая роль человека; null - доступ закрыт */
  onRoleChange: (userId: string, role: MemberRole | null) => void;
  /** Кому разрешены файлы; без списка переключателя нет */
  uploaders?: readonly string[] | undefined;
  onUploadChange?: ((userId: string, canUpload: boolean) => void) | undefined;
  /** Только показать роли, без выбора (не владелец проекта) */
  readOnly?: boolean;
  disabled?: boolean;
}

/** Роль участника или "нет доступа" */
export type RoleChoice = MemberRole | typeof NO_ROLE;

/** Пропсы строки участника */
export interface MemberRowProps extends Pick<
  MembersPickerProps,
  'onRoleChange' | 'uploaders' | 'onUploadChange'
> {
  user: User;
  role: RoleChoice;
  /** Только показать роль, без выбора */
  readOnly: boolean;
  disabled: boolean;
}
