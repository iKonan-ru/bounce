import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { InlineTitle } from '@/features/mentions';
import { PageHeader, Loading, Button, ConfirmDialog } from '@/shared/ui';
import { Navigate, useParams } from '@tanstack/react-router';
import { useProjectTaskPage } from '../hooks/use-project-task-page';

/** Настройки и удаление задачи с теми же правами, что у видео. */
export function ProjectTaskEditPage(): ReactNode {
  const { projectId, taskId } = useParams({
    from: '/app/p/$projectId/tasks/$taskId/edit',
  });
  const state = useProjectTaskPage(projectId, taskId);
  const onTitleSave = (title: string): void => {
    void state.onSave({ title }).catch(() => undefined);
  };

  if (state.isPending) {
    return <Loading className="h-60 rounded-xl" />;
  }

  if (!state.task || state.isError) {
    return (
      <p className="text-led-red">Задача не найдена или нет соединения.</p>
    );
  }

  if (!state.canEdit) {
    return (
      <Navigate
        to="/p/$projectId/tasks/$taskId"
        params={{ projectId, taskId }}
      />
    );
  }

  const crumbs = [
    ...state.crumbs,
    {
      label: state.task.title,
      link: {
        to: '/p/$projectId/tasks/$taskId' as const,
        params: { projectId, taskId },
      },
    },
  ];
  const title = (
    <InlineTitle
      value={state.task.title}
      label="Переименовать задачу"
      maxLength={120}
      onSave={onTitleSave}
    />
  );
  const deleteTitle = `Удалить задачу "${state.task.title}"?`;

  return (
    <>
      <PageHeader crumbs={crumbs} title={title} meta="Настройки задачи" />
      <div>
        <Button
          variant="ghost"
          className="text-led-red hover:bg-led-red/10 hover:text-led-red"
          onClick={state.onDelete}
        >
          <Trash2 data-icon="inline-start" />
          Удалить задачу
        </Button>
      </div>
      <ConfirmDialog
        open={state.isConfirming}
        onOpenChange={state.setIsConfirming}
        title={deleteTitle}
        description="Задача, ее этапы и заметки будут удалены."
        confirmLabel="Удалить"
        onConfirm={state.onDeleteConfirm}
        isBusy={state.isRemoving}
      />
    </>
  );
}
