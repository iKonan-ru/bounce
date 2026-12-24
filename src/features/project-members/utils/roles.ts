import type { MemberRole, Roles } from '@/entities/project';
import { MEMBER_ROLES } from '@/entities/project';

/** Роли проекта, где у пользователя новая роль (или нет доступа) */
export function getRolesWithMember(
  roles: Roles,
  userId: string,
  nextRole: MemberRole | null
): Roles {
  const nextRoles: Roles = {};
  for (const role of MEMBER_ROLES) {
    const otherIds = (roles[role] ?? []).filter(
      (memberId) => memberId !== userId
    );
    const idsWithUser = [...otherIds, userId];
    nextRoles[role] = role === nextRole ? idsWithUser : otherIds;
  }

  return nextRoles;
}
