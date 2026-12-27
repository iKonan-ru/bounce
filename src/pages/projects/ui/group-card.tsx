import { ChevronDown, MoreVertical } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useId } from 'react';
import type { Project } from '@/entities/project';
import { useGroupContent, useLayoutItem } from '@/features/project-layout';
import {
  Button,
  Collapse,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import {
  CARD_PLACE_CLASS_NAME,
  GROUP_NOTCH_CLASS_NAME,
  PROJECT_GRID_CLASS_NAME,
} from '../constants/layout';
import { PROJECT_CARD_CLASS_NAME } from '../constants/projects';
import type { GroupCardProps } from '../types/layout';
import { GroupFace } from './group-face';
import { ProjectCard } from './project-card';

/** Группа: карточка как у проекта, по нажатию проекты раскрываются под её рядом */
export function GroupCard({
  group,
  index,
  isOpen,
  onToggle,
  actions,
  onRename,
  onDelete,
}: GroupCardProps): ReactNode {
  const contentId = useId();
  const card = useLayoutItem(group.id, isOpen);
  const content = useGroupContent(group.id, isOpen);
  const isEmpty = group.pinned.length + group.projects.length === 0;
  const contentStyle = { '--index': index } as CSSProperties;
  const onToggleClick = (): void => onToggle(group.id);
  const onRenameSelect = (): void => onRename(group.id);
  const onDeleteSelect = (): void => onDelete(group.id);
  const renderCard = (project: Project, isPinned: boolean): ReactNode => (
    <ProjectCard
      key={project.id}
      project={project}
      isPinned={isPinned}
      groupId={group.id}
      actions={actions}
    />
  );

  return (
    <>
      <li className={CARD_PLACE_CLASS_NAME}>
        <div
          ref={card.setNodeRef}
          {...card.motionProps}
          className={cn('relative h-full', card.dragClassName)}
        >
          <button
            type="button"
            aria-label={`Группа: ${group.name}`}
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={onToggleClick}
            className={cn(PROJECT_CARD_CLASS_NAME, 'w-full text-left', {
              'pr-13': actions.canArrange,
              'ring-dim/60 dark:ring-dim/60': isOpen,
            })}
            {...card.listeners}
          >
            <GroupFace group={group} />
            <ChevronDown
              className={cn(
                'size-4 shrink-0 text-dim transition-[rotate] duration-200 motion-reduce:transition-none',
                { '-rotate-90': !isOpen }
              )}
            />
          </button>
          {actions.canArrange && (
            <div className="absolute inset-y-0 right-2 flex items-center">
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
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={onDeleteSelect}
                  >
                    Удалить группу
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </li>
      <li {...content.motionProps} className="col-span-full -mt-2">
        <Collapse isOpen={isOpen}>
          {/* сверху - место под уголок, снизу - расстояние до следующего ряда */}
          <div className="pt-2 pb-3">
            <div
              ref={content.setNodeRef}
              id={contentId}
              style={contentStyle}
              className={cn(
                'relative rounded-2xl bg-groove/50 p-3 dark:bg-black/25',
                GROUP_NOTCH_CLASS_NAME,
                content.dragClassName
              )}
            >
              {isEmpty ? (
                <p className="px-1 text-sm text-dim">
                  Группа пуста. Перетащите сюда проект.
                </p>
              ) : (
                <ul aria-label={group.name} className={PROJECT_GRID_CLASS_NAME}>
                  {group.pinned.map((project) => renderCard(project, true))}
                  {group.projects.map((project) => renderCard(project, false))}
                </ul>
              )}
            </div>
          </div>
        </Collapse>
      </li>
    </>
  );
}
