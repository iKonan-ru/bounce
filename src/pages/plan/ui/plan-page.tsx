import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { PushOffer } from '@/features/push';
import {
  Button,
  EmptyState,
  FilterBar,
  Loading,
  PageActions,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { NewTaskDialog } from '@/widgets/plan';
import { usePlan } from '../hooks/use-plan';
import type { PlanEntry } from '../types/plan';
import { PlanScope } from '../types/plan';
import { PlanEntryDialog } from './plan-entry-dialog';
import { PlanEntryRow } from './plan-entry-row';
import { CollapsedSection, PlanGroupSection } from './plan-sections';

/**
 * Дела проекта: что сделать и к какому сроку
 *
 * Собраны свои дела, начатые и назначенные этапы песен, видео и задач и публикации
 */
export function PlanPage(): ReactNode {
  const state = usePlan();
  const { projectId, canWork, scope, isAllEmpty } = state;
  const canShowEmpty = state.isEmpty && !state.isError && !state.isIncomplete;

  const renderEntry = (entry: PlanEntry): ReactNode => (
    <PlanEntryRow
      entry={entry}
      projectId={projectId}
      canWork={canWork}
      showPeople={scope === PlanScope.All}
      onOpen={state.onOpen}
    />
  );

  return (
    <>
      <PageActions>
        {canWork && (
          <Button className="max-sm:px-2.5" onClick={state.onCreateClick}>
            <Plus data-icon="inline-start" />
            Новое дело
          </Button>
        )}
      </PageActions>
      {state.isLoading ? (
        <Loading className="h-40 rounded-xl" />
      ) : (
        <>
          {state.hasMine && <PushOffer />}
          <div className="mb-4 flex">
            <FilterBar>
              {state.scopeOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={scope === option.value}
                  data-selected={scope === option.value}
                  onClick={() => state.onScopeSelect(option.value)}
                  className={cn(
                    'flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm transition-colors',
                    scope === option.value
                      ? 'bg-groove font-medium text-ink'
                      : 'text-dim hover:bg-groove/50 hover:text-ink'
                  )}
                >
                  {option.label}
                  <span className="text-xs text-dim tabular-nums">
                    {option.count}
                  </span>
                </button>
              ))}
            </FilterBar>
          </div>
          {!state.isOnline && (
            <p role="status" className="mb-4 text-sm text-dim">
              Сохраненные данные. Без сети список может быть неполным.
            </p>
          )}
          {state.isOnline && state.isError && (
            <p role="status" className="mb-4 text-sm text-led-red">
              Не удалось обновить часть дел. Показаны доступные данные.
            </p>
          )}
          <div className="flex flex-col gap-6">
            {canShowEmpty && (
              <EmptyState>
                <span className="mb-1 block font-semibold text-ink">
                  {isAllEmpty ? 'Дел пока нет' : 'На вас ничего не записано'}
                </span>
                {!isAllEmpty && 'Дела остальных - во вкладке "Все"'}
              </EmptyState>
            )}
            {state.groups.map((group) => (
              <PlanGroupSection
                key={group.bucket}
                group={group}
                renderEntry={renderEntry}
              />
            ))}
            {/* key: на другой вкладке список сразу в своём виде, а не сворачивается на глазах */}
            <CollapsedSection
              key={scope}
              title="Без срока"
              entries={state.undated}
              isOpen={state.isUndatedOpen}
              onToggle={state.onUndatedToggle}
              renderEntry={renderEntry}
            />
            <CollapsedSection
              title="Сделано"
              entries={state.done}
              isOpen={state.isDoneOpen}
              onToggle={state.onDoneToggle}
              renderEntry={renderEntry}
            />
          </div>
        </>
      )}
      {state.opened && (
        <PlanEntryDialog
          entry={state.opened}
          projectId={projectId}
          canWork={canWork}
          onClose={state.onClose}
        />
      )}
      {state.isCreating && (
        <NewTaskDialog
          projectId={projectId}
          onClose={state.onCreateClose}
          onCreated={state.onCreated}
        />
      )}
    </>
  );
}
