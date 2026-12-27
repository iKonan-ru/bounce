import { ChevronDown, Folder, MoreVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { useId } from 'react';
import {
  Button,
  Collapse,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import type { GroupSectionProps } from '../types/layout';
import { ProjectGrid } from './project-grid';

/** Группа проектов: сворачивается, внутри - карточки */
export function GroupSection({
  group,
  isOpen,
  onToggle,
  actions,
  onRename,
  onDelete,
}: GroupSectionProps): ReactNode {
  const contentId = useId();
  const count = group.pinned.length + group.projects.length;
  const onToggleClick = (): void => onToggle(group.id);
  const onRenameSelect = (): void => onRename(group.id);
  const onDeleteSelect = (): void => onDelete(group.id);

  return (
    <section
      aria-label={group.name}
      className="rounded-2xl bg-groove/50 p-2 dark:bg-black/25"
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={onToggleClick}
          className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-groove"
        >
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-dim transition-[rotate] duration-200 motion-reduce:transition-none',
              { '-rotate-90': !isOpen }
            )}
          />
          <Folder className="size-4 shrink-0 text-dim" strokeWidth={1.75} />
          <span className="truncate font-medium">{group.name}</span>
          <span className="text-sm text-dim tabular-nums">{count}</span>
        </button>
        {actions.canArrange && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Действия с группой: ${group.name}`}
                className="text-dim"
              >
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onRenameSelect}>
                Переименовать
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={onDeleteSelect}>
                Удалить группу
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <Collapse isOpen={isOpen}>
        {/* отступ в пиксель: обводка карточек не обрезается краем блока */}
        <div id={contentId} className="p-px pt-2">
          {count > 0 ? (
            <ProjectGrid
              pinned={group.pinned}
              projects={group.projects}
              groupId={group.id}
              actions={actions}
            />
          ) : (
            <p className="px-2 pb-2 text-sm text-dim">
              Группа пуста. Перенести в неё проект можно через его меню.
            </p>
          )}
        </div>
      </Collapse>
    </section>
  );
}
