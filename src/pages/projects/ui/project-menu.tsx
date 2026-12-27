import { FolderPlus, MoreVertical, Pin, PinOff } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui';
import { NO_GROUP } from '../constants/layout';
import type { ProjectMenuProps } from '../types/layout';

/** Меню проекта: закрепить и перенести в группу */
export function ProjectMenu({
  project,
  isPinned,
  groupId,
  actions,
}: ProjectMenuProps): ReactNode {
  const onPinSelect = (): void => actions.onPinToggle(project.id);
  const onGroupSelect = (value: string): void => {
    if (value !== (groupId ?? NO_GROUP)) {
      actions.onGroupChange(project.id, value || null);
    }
  };
  const onNewGroupSelect = (): void => actions.onGroupCreate(project.id);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Действия: ${project.name}`}
          className="text-dim"
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        <DropdownMenuItem onSelect={onPinSelect}>
          {isPinned ? <PinOff /> : <Pin />}
          {isPinned ? 'Открепить' : 'Закрепить'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Переместить в группу</DropdownMenuLabel>
        {actions.groups.length > 0 && (
          <DropdownMenuRadioGroup
            value={groupId ?? NO_GROUP}
            onValueChange={onGroupSelect}
          >
            <DropdownMenuRadioItem value={NO_GROUP}>
              Без группы
            </DropdownMenuRadioItem>
            {actions.groups.map((group) => (
              <DropdownMenuRadioItem key={group.id} value={group.id}>
                <span className="min-w-0 truncate">{group.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        )}
        <DropdownMenuItem onSelect={onNewGroupSelect}>
          <FolderPlus />
          Новая группа
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
