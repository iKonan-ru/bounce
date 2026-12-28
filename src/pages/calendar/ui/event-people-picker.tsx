import { Check } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import { AvatarStack, PeopleKind, useProjectPeople } from '@/entities/project';
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SelectButton,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import type {
  EventPeoplePickerProps,
  PeopleOptionProps,
} from '../types/event-form';

/** Пункт с галочкой; список остаётся открытым: выбирают нескольких */
function PeopleOption({
  label,
  isChosen,
  onSelect,
  children,
}: PropsWithChildren<PeopleOptionProps>): ReactNode {
  return (
    <DropdownMenuItem
      role="menuitemcheckbox"
      aria-checked={isChosen}
      onSelect={(event) => {
        event.preventDefault();
        onSelect();
      }}
      className="gap-2.5"
    >
      {children}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Check className={cn('size-4', { invisible: !isChosen })} />
    </DropdownMenuItem>
  );
}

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
        <PeopleOption
          label="Все в проекте"
          isChosen={isEveryone}
          onSelect={onEveryoneSelect}
        />
        <DropdownMenuSeparator />
        {people.map((user) => (
          <PeopleOption
            key={user.id}
            label={user.name}
            isChosen={value.includes(user.id)}
            onSelect={() => onPersonToggle(user.id)}
          >
            <Avatar user={user} className="size-5 text-[0.5625rem]" />
          </PeopleOption>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
