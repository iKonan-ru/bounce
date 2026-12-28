import { CalendarDays, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDateField } from '../hooks/use-date-field';
import type { DateFieldProps } from '../types/date-field';
import { cn } from '../utils/cn';
import { Button } from './kit/button';
import { Calendar } from './kit/calendar';
import { Popover, PopoverTrigger, PopoverContent } from './kit/popover';
import { SelectButton } from './select-button';

/** Дата без времени (срок этапа, релиз): кнопка с датой, по нажатию - календарь */
export function DateField({
  id,
  value,
  onChange,
  placeholder = 'Выбрать дату',
  disabled,
  isOverdue,
  isClearable = true,
  label,
  minDay,
}: DateFieldProps): ReactNode {
  const {
    isOpen,
    setIsOpen,
    day,
    triggerLabel,
    isDateRequired,
    calendarMonthProps,
    canClear,
    onDateSelect,
    onClearClick,
  } = useDateField({ value, onChange, placeholder, disabled, isClearable });

  return (
    <div className="flex items-center gap-1">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <SelectButton
            id={id}
            disabled={disabled}
            isDim={!value}
            hasChevron={!disabled}
            className={cn('disabled:opacity-100', {
              'text-led-red': isOverdue,
            })}
          >
            <CalendarDays className="size-4" />
            {(value && label) || triggerLabel}
          </SelectButton>
        </PopoverTrigger>
        <PopoverContent align="end">
          <Calendar
            mode="single"
            required={isDateRequired}
            selected={day}
            {...calendarMonthProps}
            disabled={minDay && { before: minDay }}
            onSelect={onDateSelect}
          />
        </PopoverContent>
      </Popover>
      {canClear && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Убрать дату"
          className="text-dim"
          onClick={onClearClick}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
