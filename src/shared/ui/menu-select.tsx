import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type {
  MenuSelectProps,
  MenuSelectItemProps,
} from '../types/menu-select';
import { cn } from '../utils/cn';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from './kit/dropdown-menu';
import { SelectButton } from './select-button';

/**
 * Выбор одного варианта, как у статусов: тихая кнопка со стрелкой, меню с галочкой у текущего
 *
 * Единый вид для всех выпадающих списков
 */
export function MenuSelect<Value extends string>({
  value,
  options,
  onChange,
  label,
  isDim,
  disabled,
  isReadOnly,
  className,
  align = 'end',
}: MenuSelectProps<Value>): ReactNode {
  const currentOption = options.find((option) => option.value === value);
  const currentLabel = currentOption?.label ?? '';
  const triggerLabel = `${label}: ${currentLabel}`;

  if (isReadOnly) {
    return (
      <span
        className={cn('flex min-w-0 items-center gap-2 text-sm', {
          'text-dim': isDim,
        })}
      >
        {currentOption?.icon}
        <span className="truncate">{currentLabel}</span>
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SelectButton
          isDim={isDim}
          disabled={disabled}
          aria-label={triggerLabel}
          className={cn('max-w-56', className)}
        >
          {currentOption?.icon}
          <span className="truncate">{currentLabel}</span>
        </SelectButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className="max-h-80 min-w-44 overflow-y-auto"
      >
        {options.map((option) => (
          <MenuSelectItem
            key={option.value}
            option={option}
            currentValue={value}
            onSelect={onChange}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Пункт меню выбора: значок, название с пояснением и галочка у текущего */
function MenuSelectItem<Value extends string>({
  option,
  currentValue,
  onSelect,
}: MenuSelectItemProps<Value>): ReactNode {
  const isCurrent = option.value === currentValue;
  const onItemSelect = (): void => {
    if (!isCurrent) {
      onSelect(option.value);
    }
  };

  return (
    <>
      {option.isSeparated && <DropdownMenuSeparator />}
      <DropdownMenuItem onSelect={onItemSelect} className="gap-2.5">
        {option.icon}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{option.label}</span>
          {option.hint && (
            <span className="text-xs text-dim">{option.hint}</span>
          )}
        </span>
        {isCurrent && <Check className="size-4 shrink-0" />}
      </DropdownMenuItem>
    </>
  );
}
