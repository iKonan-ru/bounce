import { Check } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import { DropdownMenuItem } from '@/shared/ui';
import { cn } from '@/shared/utils';
import type { CheckOptionProps } from '../types/calendar';

/** Пункт меню с галочкой; меню остаётся открытым: отмечают несколько */
export function CheckOption({
  label,
  isChosen,
  onSelect,
  children,
}: PropsWithChildren<CheckOptionProps>): ReactNode {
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
