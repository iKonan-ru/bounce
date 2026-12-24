import { toast } from 'sonner';
import type { MemberRole, Project, Roles } from '@/entities/project';
import {
  ProjectRole,
  setMemberRole,
  setMemberUpload,
} from '@/entities/project';
import { pb, queryKeys } from '@/shared/api';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import type { UseMembersResult } from '../types/project-settings';

/** Роли участников проекта, право загружать файлы и их сохранение */
export function useMembers(project: Project): UseMembersResult {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (change: () => Promise<Project>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
    onError: () =>
      toast.error('Участники не сохранились: проверьте соединение'),
  });
  const roles: Roles = {
    [ProjectRole.Editor]: project.editors ?? [],
    [ProjectRole.Contributor]: project.contributors ?? [],
    [ProjectRole.Commenter]: project.commenters ?? [],
    [ProjectRole.Viewer]: project.viewers ?? [],
  };

  const onRoleChange = (userId: string, role: MemberRole | null): void => {
    save.mutate(() => setMemberRole(pb, project.id, userId, role));
  };

  const onUploadChange = (userId: string, canUpload: boolean): void => {
    save.mutate(() => setMemberUpload(pb, project.id, userId, canUpload));
  };

  return {
    roles,
    uploaders: project.uploaders ?? [],
    isSaving: save.isPending,
    onRoleChange,
    onUploadChange,
  };
}
