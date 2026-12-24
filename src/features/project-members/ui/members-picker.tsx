import type { ReactNode } from 'react';
import type { Roles } from '@/entities/project';
import {
  MEMBER_ROLES,
  ROLE_LABEL,
  ProjectRole,
  UPLOAD_CHOICE_ROLES,
  UploadToggle,
} from '@/entities/project';
import type { User } from '@/entities/user';
import { usersQuery } from '@/entities/user';
import { GROUP_ROWS } from '@/shared/constants';
import { Avatar, MenuSelect } from '@/shared/ui';
import { useQuery } from '@tanstack/react-query';
import { NO_ROLE, ROLE_OPTIONS } from '../constants/members-picker';
import type {
  RoleChoice,
  MembersPickerProps,
  MemberRowProps,
} from '../types/members-picker';

/** Роль пользователя в проекте; без роли - "нет доступа" */
function getMemberRole(roles: Roles, userId: string): RoleChoice {
  return (
    MEMBER_ROLES.find((role) => (roles[role] ?? []).includes(userId)) ?? NO_ROLE
  );
}

/**
 * Пользователи в списке, кроме владельца: участники - всегда, остальные - только если роль
 * можно выбрать
 *
 * Заблокированных не добавить, но уже участника видно - роль можно снять
 */
function getListedUsers(
  users: readonly User[],
  ownerId: string,
  roles: Roles,
  readOnly: boolean
): User[] {
  const checkIsListed = (user: User): boolean => {
    if (user.id === ownerId) {
      return false;
    }

    const hasRole = getMemberRole(roles, user.id) !== NO_ROLE;

    if (hasRole) {
      return true;
    }

    const canAdd = !readOnly && !user.disabled;

    return canAdd;
  };

  return users.filter(checkIsListed);
}

/** Кто из заведённых пользователей видит проект и с какой ролью; владелец - всегда, его не снять */
export function MembersPicker({
  ownerId,
  value,
  onRoleChange,
  uploaders,
  onUploadChange,
  readOnly = false,
  disabled = false,
}: MembersPickerProps): ReactNode {
  const users = useQuery(usersQuery);
  const owner = users.data?.find((user) => user.id === ownerId);
  const others = getListedUsers(users.data ?? [], ownerId, value, readOnly);
  const isEmpty = users.isSuccess && others.length === 0;

  return (
    <ul className={GROUP_ROWS}>
      {owner && (
        <li className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <Avatar user={owner} className="size-7 text-xs" />
          <span className="min-w-0 flex-1 basis-36 truncate">
            {owner.name} <span className="text-dim">@{owner.username}</span>
          </span>
          <span className="ml-auto text-sm text-dim">
            {ROLE_LABEL[ProjectRole.Owner]}
          </span>
        </li>
      )}
      {others.map((user) => (
        <MemberRow
          key={user.id}
          user={user}
          role={getMemberRole(value, user.id)}
          uploaders={uploaders}
          readOnly={readOnly}
          disabled={disabled}
          onRoleChange={onRoleChange}
          onUploadChange={onUploadChange}
        />
      ))}
      {isEmpty && (
        <li className="px-4 py-3 text-sm text-dim">
          {readOnly ? 'Других участников нет' : 'Других пользователей пока нет'}
        </li>
      )}
    </ul>
  );
}

/** Участник: аватар, имя и роль - текстом или выбором; право на файлы - где его выбирают */
function MemberRow({
  user,
  role,
  uploaders,
  readOnly,
  disabled,
  onRoleChange,
  onUploadChange,
}: MemberRowProps): ReactNode {
  const hasNoRole = role === NO_ROLE;
  const roleLabel = hasNoRole ? '' : ROLE_LABEL[role];
  const roleMenuLabel = `Доступ: ${user.name}`;
  const canChooseUpload =
    !readOnly && onUploadChange && UPLOAD_CHOICE_ROLES.has(role);
  const onRoleSelect = (roleChoice: RoleChoice): void => {
    onRoleChange(user.id, roleChoice === NO_ROLE ? null : roleChoice);
  };
  const onUploadToggle = (checked: boolean): void => {
    onUploadChange?.(user.id, checked);
  };

  return (
    <li className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
      <Avatar user={user} className="size-7 text-xs" />
      <span className="min-w-0 flex-1 basis-36 truncate">
        {user.name} <span className="text-dim">@{user.username}</span>
        {user.disabled && <span className="text-dim"> · заблокирован</span>}
      </span>
      {readOnly ? (
        <span className="ml-auto text-sm text-dim">{roleLabel}</span>
      ) : (
        <MenuSelect
          className="ml-auto"
          label={roleMenuLabel}
          value={role}
          isDim={hasNoRole}
          disabled={disabled}
          onChange={onRoleSelect}
          options={ROLE_OPTIONS}
        />
      )}
      {canChooseUpload && (
        <UploadToggle
          checked={(uploaders ?? []).includes(user.id)}
          disabled={disabled}
          onCheckedChange={onUploadToggle}
        />
      )}
    </li>
  );
}
