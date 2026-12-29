import { ListFilter } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui';
import type { ShowMenuProps } from '../types/calendar';
import { CheckOption } from './check-option';

/** Что показывать в календаре; кнопка залита, пока что-то скрыто */
export function ShowMenu({
  filter,
  isFiltered,
  onFilterChange,
}: ShowMenuProps): ReactNode {
  const { hasEvents, hasDeadlines, isMine } = filter;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={isFiltered ? 'secondary' : 'ghost'}
          aria-label={isFiltered ? 'Показывать: не всё' : 'Показывать'}
          className="h-11 max-md:w-11 max-md:px-0"
        >
          <ListFilter />
          <span className="max-md:hidden">Показывать</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <CheckOption
          label="События"
          isChosen={hasEvents}
          onSelect={() => onFilterChange({ ...filter, hasEvents: !hasEvents })}
        />
        <CheckOption
          label="Сроки и публикации"
          isChosen={hasDeadlines}
          onSelect={() =>
            onFilterChange({ ...filter, hasDeadlines: !hasDeadlines })
          }
        />
        <DropdownMenuSeparator />
        <CheckOption
          label="Только мои"
          isChosen={isMine}
          onSelect={() => onFilterChange({ ...filter, isMine: !isMine })}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
