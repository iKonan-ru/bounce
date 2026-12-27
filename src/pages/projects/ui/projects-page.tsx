import { FolderPlus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Loading,
  OrderToggle,
  PageHeader,
} from '@/shared/ui';
import { NO_CRUMBS } from '../constants/projects';
import { useProjectGroups } from '../hooks/use-project-groups';
import { useProjectsPage } from '../hooks/use-projects-page';
import { getLayoutChunks } from '../utils/layout';
import { GroupDialog } from './group-dialog';
import { GroupSection } from './group-section';
import { NewProjectDialog } from './new-project-dialog';
import { ProjectGrid } from './project-grid';
import { ProjectsOrder } from './projects-order';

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
  const { actions, isOrdering, dialogTarget, deletingGroup } = groups;

  const headerActions = (
    <>
      {groups.canOrder && (
        <OrderToggle
          isOrdering={isOrdering}
          toggleRef={groups.orderToggleRef}
          onClick={groups.onOrderToggle}
        />
      )}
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
      {arranged && isOrdering && (
        <div ref={groups.orderRef}>
          <ProjectsOrder
            pinned={arranged.pinned}
            items={arranged.items}
            onOrderChange={groups.onOrderChange}
          />
        </div>
      )}
      {arranged && !isOrdering && (
        <div className="flex flex-col gap-3">
          {getLayoutChunks(arranged).map((chunk) =>
            chunk.group ? (
              <GroupSection
                key={chunk.id}
                group={chunk.group}
                isOpen={groups.checkIsGroupOpen(chunk.id)}
                onToggle={groups.onGroupToggle}
                actions={actions}
                onRename={groups.onGroupRename}
                onDelete={groups.onGroupDelete}
              />
            ) : (
              <ProjectGrid
                key={chunk.id}
                pinned={chunk.pinned}
                projects={chunk.projects}
                groupId={null}
                actions={actions}
              />
            )
          )}
        </div>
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
