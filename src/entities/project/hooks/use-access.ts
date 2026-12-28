import { useMe } from '@/shared/hooks';
import { useQuery } from '@tanstack/react-query';
import { projectQuery } from '../api/queries';
import type { Access } from '../types/access';
import { ProjectDirection } from '../types/directions';
import { getProjectRole, getAbilities } from '../utils/roles';

/** Роль текущего пользователя в проекте и что ему можно. Пока проект не загружен - ничего */
export function useAccess(projectId: string): Access {
  const me = useMe();
  const project = useQuery(projectQuery(projectId));
  const role = project.data ? getProjectRole(project.data, me?.id) : null;

  const abilities = getAbilities(role);
  const isUploader = (project.data?.uploaders ?? []).includes(me?.id ?? '');

  const isMusicEnabled =
    project.data?.directions.includes(ProjectDirection.music) === true;

  return {
    role,
    isMusicEnabled,
    isTasksEnabled:
      project.data?.directions.includes(ProjectDirection.other) === true,
    isVideoEnabled:
      project.data?.directions.includes(ProjectDirection.video) === true,
    isCalendarEnabled: project.data?.calendar_enabled === true,
    isReleaseEnabled:
      isMusicEnabled && project.data?.music_release_enabled === true,
    canUploadFiles: abilities.canEdit || isUploader,
    ...abilities,
  };
}
