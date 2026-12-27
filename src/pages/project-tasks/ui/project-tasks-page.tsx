import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ProjectTask } from '@/entities/project-task';
import { NewProjectTaskDialog } from '@/features/create-project-task';
import { GROUP_ROWS } from '@/shared/constants';
import {
  PageActions,
  FilterTabs,
  OrderToggle,
  Button,
  Loading,
  SortableList,
  EmptyState,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import {
  TABLE_COLUMNS,
  ORDER_PRESS_DELAY_MS,
} from '../constants/project-tasks';
import { useProjectTasksPage } from '../hooks/use-project-tasks-page';
import { ProjectTaskRow } from './project-task-row';

/** Карточки задач проекта */
export function ProjectTasksPage(): ReactNode {
  const {
    projectId,
    tasks,
    stages,
    visibleTasks,
    filter,
    filterCounts,
    onFilterSelect,
    isOrdering,
    canOrder,
    listRef,
    orderToggleRef,
    onOrderToggle,
    canEdit,
    isPending,
    isError,
    isEnabled,
    isCreating,
    onCreate,
    onClose,
    onReorder,
  } = useProjectTasksPage();
  const renderRow = (task: ProjectTask): ReactNode => (
    <ProjectTaskRow
      task={task}
      stages={stages.filter((stage) => stage.project_task === task.id)}
      isOrdering={isOrdering}
      projectId={projectId}
    />
  );

  if (isPending) {
    return <Loading className="h-40 rounded-xl" />;
  }

  if (!isEnabled && !isError) {
    return <p className="text-dim">Раздел "Задачи" не включен.</p>;
  }

  return (
    <>
      <PageActions>
        {canEdit && (
          <Button
            className="max-sm:px-2.5"
            onClick={onCreate}
            disabled={isPending || isError}
          >
            <Plus data-icon="inline-start" />
            Новая задача
          </Button>
        )}
      </PageActions>
      {isError && <p className="text-led-red">Задачи не загрузились.</p>}
      {tasks.length > 0 && (
        <>
          <FilterTabs
            options={filterCounts}
            value={filter}
            onChange={onFilterSelect}
            isDisabled={isOrdering}
          >
            {canOrder && (
              <OrderToggle
                isOrdering={isOrdering}
                toggleRef={orderToggleRef}
                onClick={onOrderToggle}
              />
            )}
          </FilterTabs>
          {visibleTasks.length === 0 && (
            <EmptyState>Таких задач нет</EmptyState>
          )}
          <div
            aria-hidden="true"
            className={cn('hidden px-4 py-2 text-xs text-dim', TABLE_COLUMNS)}
          >
            <span>Задача</span>
            <span>Статус</span>
            <span>Прогресс</span>
          </div>
          <div ref={listRef}>
            {isOrdering ? (
              <SortableList
                items={visibleTasks}
                onReorder={onReorder}
                isWhole
                pressDelay={ORDER_PRESS_DELAY_MS}
                className={cn(
                  GROUP_ROWS,
                  'ring-2 ring-ring/40 dark:ring-ring/50'
                )}
              >
                {renderRow}
              </SortableList>
            ) : (
              <ul className={GROUP_ROWS}>
                {visibleTasks.map((task) => (
                  <li key={task.id}>{renderRow(task)}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {!isError && tasks.length === 0 && (
        <EmptyState
          action={
            canEdit && (
              <Button variant="secondary" onClick={onCreate}>
                <Plus data-icon="inline-start" />
                Новая задача
              </Button>
            )
          }
        >
          Задач пока нет
        </EmptyState>
      )}
      {isCreating && canEdit && (
        <NewProjectTaskDialog projectId={projectId} onClose={onClose} />
      )}
    </>
  );
}
