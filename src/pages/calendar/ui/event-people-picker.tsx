import type { ReactNode } from 'react';
import { AvatarStack, PeopleKind, useProjectPeople } from '@/entities/project';
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SelectButton,
} from '@/shared/ui';
import type { EventPeoplePickerProps } from '../types/event-form';
import { CheckOption } from './check-option';

/** Участники события: все в проекте или выбранные люди, в том числе с доступом только на просмотр */
export function EventPeoplePicker({
  projectId,
  isEveryone,
  value,
  disabled,
  onEveryoneSelect,
  onPersonToggle,
}: EventPeoplePickerProps): ReactNode {
  const people = useProjectPeople(projectId, PeopleKind.Active, value);
  const chosen = people.filter((user) => value.includes(user.id));
  const label = isEveryone
    ? 'Все в проекте'
    : chosen.map((user) => user.name).join(', ') || 'Никто';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SelectButton aria-label={`Участники: ${label}`} disabled={disabled}>
          {!isEveryone && <AvatarStack users={chosen} />}
          <span className="truncate">{label}</span>
        </SelectButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80">
        <CheckOption
          label="Все в проекте"
          isChosen={isEveryone}
          onSelect={onEveryoneSelect}
        />
        <DropdownMenuSeparator />
        {people.map((user) => (
          <CheckOption
            key={user.id}
            label={user.name}
            isChosen={value.includes(user.id)}
            onSelect={() => onPersonToggle(user.id)}
          >
            <Avatar user={user} className="size-5 text-[0.5625rem]" />
          </CheckOption>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
