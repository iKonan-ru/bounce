import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { GROUP_ROWS } from '@/shared/constants';
import { Section } from '@/shared/ui';
import { useMaterialTasks } from '../hooks/use-material-tasks';
import type { MaterialTasksProps } from '../types/material-tasks';
import { NewTaskDialog } from './new-task-dialog';
import { TaskDialog } from './task-dialog';
import { WorkRow } from './work-row';

/** Дела песни или видео - на их страницах, те же, что в разделе "Дела" */
export function MaterialTasks(props: MaterialTasksProps): ReactNode {
  const { projectId } = props;
  const state = useMaterialTasks(props);
  const { items, canWork } = state;
  const hasItems = items.length > 0;

  if (!canWork && !hasItems) {
    return null;
  }

  const count = hasItems && (
    <span className="text-sm text-dim tabular-nums">{items.length}</span>
  );

  return (
    <Section title="Дела" action={count}>
      {state.isError && (
        <p className="mb-3 text-sm text-led-red">Дела не загрузились.</p>
      )}
      <div className={GROUP_ROWS}>
        {hasItems && (
          <ul className="divide-y divide-border/70 dark:divide-border/50">
            {items.map((item) => (
              <li key={item.id} className="animate-enter">
                <WorkRow
                  item={item}
                  projectId={projectId}
                  canWork={canWork}
                  showPeople
                  isGrouped={false}
                  onOpen={() => state.onOpen(item.id)}
                />
              </li>
            ))}
          </ul>
        )}
        {canWork && (
          <button
            type="button"
            className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-dim transition-colors hover:bg-groove/40 hover:text-ink md:min-h-10"
            onClick={state.onCreateClick}
          >
            <Plus className="size-4" />
            Добавить дело
          </button>
        )}
      </div>
      {state.opened && (
        <TaskDialog
          task={state.opened}
          canWork={canWork}
          open
          onOpenChange={state.onDialogOpenChange}
        />
      )}
      {state.isCreating && (
        <NewTaskDialog
          projectId={projectId}
          media={state.media}
          onClose={state.onCreateClose}
        />
      )}
    </Section>
  );
}
