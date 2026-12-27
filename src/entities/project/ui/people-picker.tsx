import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SelectButton,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { usePeoplePicker } from '../hooks/use-people-picker';
import type {
  PeoplePickerProps,
  PersonOptionProps,
} from '../types/people-picker';
import { AvatarStack } from './avatar-stack';

/** Кто делает: несколько человек из проекта; выбор отмечается сразу, список не закрывается */
export function PeoplePicker({
  projectId,
  value,
  onChange,
  disabled,
  id,
}: PeoplePickerProps): ReactNode {
  const {
    people,
    chosenUsers,
    hasChosen,
    triggerLabel,
    namesLabel,
    handlePersonToggle,
  } = usePeoplePicker({ projectId, value, onChange });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SelectButton
          id={id}
          aria-label={triggerLabel}
          disabled={disabled}
          isDim={!hasChosen}
          hasChevron={!disabled}
          className="disabled:opacity-100"
        >
          <AvatarStack users={chosenUsers} />
          <span className="truncate">{namesLabel}</span>
        </SelectButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80">
        {people.map((user) => (
          <PersonOption
            key={user.id}
            user={user}
            chosenIds={value}
            onToggle={handlePersonToggle}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Человек в списке выбора: аватар, имя и галочка, если выбран */
function PersonOption({
  user,
  chosenIds,
  onToggle,
}: PersonOptionProps): ReactNode {
  const isChosen = chosenIds.includes(user.id);
  const onOptionSelect = (event: Event): void => {
    // можно отметить нескольких: список остаётся открытым
    event.preventDefault();
    onToggle(user.id);
  };

  return (
    <DropdownMenuItem
      role="menuitemcheckbox"
      aria-checked={isChosen}
      onSelect={onOptionSelect}
      className="gap-2.5"
    >
      <Avatar user={user} className="size-5 text-[0.5625rem]" />
      <span className="min-w-0 flex-1 truncate">{user.name}</span>
      <Check className={cn('size-4', { invisible: !isChosen })} />
    </DropdownMenuItem>
  );
}
