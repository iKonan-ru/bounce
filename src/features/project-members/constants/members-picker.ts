import { MEMBER_ROLE_OPTIONS } from '@/entities/project';
import type { MenuOption } from '@/shared/types';
import type { RoleChoice } from '../types/members-picker';

/** Значение "Нет доступа" в выборе роли */
export const NO_ROLE = 'none';

/** Варианты роли участника: роли по порядку и "Нет доступа" под чертой */
export const ROLE_OPTIONS: readonly MenuOption<RoleChoice>[] = [
  ...MEMBER_ROLE_OPTIONS,
  { value: NO_ROLE, label: 'Нет доступа', isSeparated: true },
];
