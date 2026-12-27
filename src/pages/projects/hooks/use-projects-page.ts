import { useProjectLayout } from '@/entities/project';
import { useMe } from '@/shared/hooks';
import { useSearch, useNavigate } from '@tanstack/react-router';
import type { UseProjectsPageResult } from '../types/projects';

/** Список проектов и окно нового проекта (открыто, пока в адресе ?create) */
export function useProjectsPage(): UseProjectsPageResult {
  const projectLayout = useProjectLayout();
  const me = useMe();
  const canCreate = me?.canCreateProjects === true;
  const { create } = useSearch({ from: '/app/projects' });
  const navigate = useNavigate();

  const onCreateOpenChange = (isOpen: boolean): void => {
    if (isOpen) {
      void navigate({
        to: '/projects',
        search: { create: true },
        replace: true,
      });

      return;
    }

    void navigate({ to: '/projects', search: {}, replace: true });
  };

  const onCreateClick = (): void => {
    onCreateOpenChange(true);
  };

  const isCreateRequested = create === true;
  const isCreateOpen = isCreateRequested && canCreate;
  const { arranged } = projectLayout;
  const isEmpty = arranged?.pinned.length === 0 && arranged.items.length === 0;

  return {
    projectLayout,
    isEmpty,
    canCreate,
    isCreateOpen,
    onCreateClick,
    onCreateOpenChange,
  };
}
