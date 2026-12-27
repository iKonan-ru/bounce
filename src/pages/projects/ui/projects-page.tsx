import { FolderPlus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Project } from '@/entities/project';
import { GroupDialog, LayoutDragArea } from '@/features/project-layout';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Loading,
  PageHeader,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import {
  LAYOUT_GRID_CLASS_NAME,
  PROJECT_GRID_CLASS_NAME,
} from '../constants/layout';
import { NO_CRUMBS } from '../constants/projects';
import { useProjectGroups } from '../hooks/use-project-groups';
import { useProjectsPage } from '../hooks/use-projects-page';
import { CardCopy } from './card-copy';
import { GroupCard } from './group-card';
import { NewProjectDialog } from './new-project-dialog';
import { ProjectCard } from './project-card';

/** Список проектов: свои группы, закреплённые и порядок */
export function ProjectsPage(): ReactNode {
  const {
    projectLayout,
    isEmpty,
    canCreate,
    isCreateOpen,
    onCreateClick,
    onCreateOpenChange,
  } = useProjectsPage();
  const { arranged, isPending, isLoadFailed, canArrange } = projectLayout;
  const groups = useProjectGroups(projectLayout);
  const { actions, dialogTarget, deletingGroup } = groups;
  const renderProject = (project: Project, isPinned: boolean): ReactNode => (
    <ProjectCard
      key={project.id}
      project={project}
      isPinned={isPinned}
      groupId={null}
      actions={actions}
    />
  );

  const headerActions = (
    <>
      {canArrange && !isEmpty && (
        <Button
          variant="secondary"
          title="Новая группа"
          onClick={groups.onGroupAdd}
          className="max-sm:px-2.5"
        >
          <FolderPlus />
          <span className="max-sm:sr-only">Новая группа</span>
        </Button>
      )}
      {canCreate && (
        <Button onClick={onCreateClick}>
          <Plus data-icon="inline-start" />
          Новый проект
        </Button>
      )}
    </>
  );

  return (
    <>
      <PageHeader crumbs={NO_CRUMBS} title="Проекты" actions={headerActions} />
      {isPending && <Loading className="h-20 rounded-xl" />}
      {isLoadFailed && <p className="text-led-red">Проекты не загрузились.</p>}
      {isEmpty && <EmptyState>Проектов пока нет</EmptyState>}
      {arranged && (
        <LayoutDragArea
          arranged={arranged}
          axis={groups.axis}
          canArrange={canArrange}
          onLayoutEdit={projectLayout.onLayoutEdit}
          renderCopy={(item) => <CardCopy item={item} />}
        >
          <ul className={cn(PROJECT_GRID_CLASS_NAME, LAYOUT_GRID_CLASS_NAME)}>
            {arranged.pinned.map((project) => renderProject(project, true))}
            {arranged.items.map((item, index) =>
              item.group ? (
                <GroupCard
                  key={item.id}
                  group={item.group}
                  index={arranged.pinned.length + index}
                  isOpen={groups.checkIsGroupOpen(item.id)}
                  onToggle={groups.onGroupToggle}
                  actions={actions}
                  onRename={groups.onGroupRename}
                  onDelete={groups.onGroupDelete}
                />
              ) : (
                renderProject(item.project, false)
              )
            )}
          </ul>
        </LayoutDragArea>
      )}
      <NewProjectDialog open={isCreateOpen} onOpenChange={onCreateOpenChange} />
      {dialogTarget && (
        <GroupDialog
          target={dialogTarget}
          onSubmit={groups.onDialogSubmit}
          onClose={groups.onDialogClose}
        />
      )}
      <ConfirmDialog
        open={deletingGroup !== undefined}
        onOpenChange={groups.onDeleteOpenChange}
        title={`Удалить группу "${deletingGroup?.name ?? ''}"?`}
        description="Проекты останутся в общем списке."
        confirmLabel="Удалить"
        onConfirm={groups.onDeleteConfirm}
      />
    </>
  );
}
