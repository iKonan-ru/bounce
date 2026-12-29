import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { getReminderLabel } from '@/entities/event';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  MenuSelect,
} from '@/shared/ui';
import { TIME_INPUT_CLASS_NAME } from '../constants/event-form';
import { OWN_COUNT_MAX, UNIT_OPTIONS } from '../constants/reminders';
import { useRemindersField } from '../hooks/use-reminders-field';
import type { RemindersFieldProps } from '../types/reminders';

/** Когда напомнить участникам: до пяти напоминаний, готовые или своё */
export function RemindersField(props: RemindersFieldProps): ReactNode {
  const { value, isAllDay, disabled } = props;
  const state = useRemindersField(props);

  return (
    <div
      role="group"
      aria-label="Напомнить участникам"
      className="flex flex-col gap-2 px-4 py-3"
    >
      <span className="text-dim">Напомнить участникам</span>
      <div className="flex flex-wrap gap-1.5">
        {value.map((minutes) => {
          const label = getReminderLabel(minutes, isAllDay);

          return (
            <Button
              key={minutes}
              type="button"
              variant="secondary"
              aria-label={`Убрать: ${label}`}
              disabled={disabled}
              className="h-9 gap-1.5 px-3 font-normal"
              onClick={() => state.onRemove(minutes)}
            >
              {label}
              <X className="size-3.5 text-dim" />
            </Button>
          );
        })}
        {state.canAdd && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label="Добавить напоминание"
                disabled={disabled}
                className="h-9 px-3 font-normal text-dim"
              >
                <Plus data-icon="inline-start" />
                Добавить
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              // закрывается сразу: новое напоминание сдвигает кнопку, и исчезающий список прыгал бы за ней
              className="max-h-80 data-closed:animate-none!"
            >
              {state.options.map((minutes) => (
                <DropdownMenuItem
                  key={minutes}
                  onSelect={() => state.onAdd(minutes)}
                >
                  {getReminderLabel(minutes, isAllDay)}
                </DropdownMenuItem>
              ))}
              {state.options.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={state.onOwnOpen}>
                Другое...
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {state.isOwn && state.canAdd && (
        <div className="flex flex-wrap items-center gap-2">
          <span>За</span>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={OWN_COUNT_MAX}
            aria-label="За сколько"
            value={state.count}
            disabled={disabled}
            className="h-9 w-16"
            onChange={state.onCountChange}
            onKeyDown={state.onOwnKeyDown}
          />
          {isAllDay ? (
            <>
              <span>дн. в</span>
              <Input
                type="time"
                aria-label="Во сколько"
                value={state.time}
                disabled={disabled}
                className={TIME_INPUT_CLASS_NAME}
                onChange={state.onTimeChange}
                onKeyDown={state.onOwnKeyDown}
              />
            </>
          ) : (
            <MenuSelect
              label="Единица"
              value={state.unit}
              options={UNIT_OPTIONS}
              disabled={disabled}
              className="mr-0"
              onChange={state.onUnitChange}
            />
          )}
          <Button
            type="button"
            variant="secondary"
            className="h-9"
            disabled={disabled || !state.isOwnValid}
            onClick={state.onOwnAdd}
          >
            Добавить
          </Button>
        </div>
      )}
    </div>
  );
}
