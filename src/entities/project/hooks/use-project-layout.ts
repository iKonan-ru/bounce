import { toast } from 'sonner';
import { useMe } from '@/shared/hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { editProjectLayout, projectLayoutQuery } from '../api/layout';
import { projectsQuery } from '../api/queries';
import { EMPTY_LAYOUT } from '../constants/layout';
import type { LayoutEdit, UseProjectLayoutResult } from '../types/layout';
import { arrangeProjects } from '../utils/layout';

/** Проекты, разложенные по-своему: группы, закреплённые и порядок */
export function useProjectLayout(): UseProjectLayoutResult {
  const projects = useQuery(projectsQuery);
  const saved = useQuery(projectLayoutQuery);
  const me = useMe();
  const client = useQueryClient();
  const layout = saved.data ?? EMPTY_LAYOUT;
  // isLoading, а не isPending: без сети запрос стоит, а проекты с устройства показать можно
  const isPending = projects.isPending || saved.isLoading;
  const isReady = projects.data !== undefined && !isPending;
  const onLayoutEdit = (edit: LayoutEdit): void => {
    if (!me) {
      return;
    }

    void editProjectLayout(client, me.id, edit).catch(() =>
      toast.error('Не сохранилось: проверьте соединение')
    );
  };

  return {
    arranged: isReady ? arrangeProjects(projects.data, layout) : undefined,
    layout,
    isPending,
    isLoadFailed: projects.isError && !projects.data,
    canArrange: saved.data !== undefined,
    onLayoutEdit,
  };
}
