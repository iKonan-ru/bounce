import type { ReactNode } from 'react';
import { PeoplePicker } from '@/entities/project';
import { GROUP_ROWS } from '@/shared/constants';
import {
  Button,
  Calendar,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  MenuSelect,
  Popover,
  PopoverContent,
  PopoverTrigger,
  PropRow,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { TITLE_MAX_LENGTH } from '../constants/new-task';
import { useNewTaskDialog } from '../hooks/use-new-task-dialog';
import type { DueChipProps, NewTaskDialogProps } from '../types/new-task';

/** Класс кнопки срока: выбранная - залита, как выбранный фильтр */
function getChipClassName(isChosen: boolean): string {
  return cn(
    'flex h-10 items-center rounded-lg px-3 ring-1 transition-colors md:h-9',
    {
      'bg-groove font-medium text-ink ring-transparent': isChosen,
      'text-dim ring-border hover:text-ink': !isChosen,
    }
  );
}

/** Кнопка срока */
function DueChip({ label, isChosen, onClick }: DueChipProps): ReactNode {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onClick}
      className={getChipClassName(isChosen)}
    >
      {label}
    </button>
  );
}

/** Новое дело: что сделать, когда, кто делает и к чему относится */
export function NewTaskDialog(props: NewTaskDialogProps): ReactNode {
  const state = useNewTaskDialog(props);

  return (
    <Dialog open onOpenChange={state.onOpenChange}>
      <DialogContent showCloseButton={!state.isPending}>
        <form onSubmit={state.onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Новое дело</DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="new-task-title" className="sr-only">
              Что сделать
            </Label>
            <Input
              ref={state.inputRef}
              id="new-task-title"
              autoFocus
              autoComplete="off"
              placeholder="Что сделать"
              maxLength={TITLE_MAX_LENGTH}
              value={state.title}
              onChange={state.onTitleChange}
              onSelect={state.onTitleSelect}
              onKeyDown={state.onTitleKeyDown}
              disabled={state.isPending}
            />
            {state.mentionsMenu}
          </div>
          <div role="group" aria-labelledby="new-task-due">
            <p id="new-task-due" className="mb-2 text-dim">
              Когда
            </p>
            <div className="flex flex-wrap gap-1.5">
              <DueChip
                label="Сегодня"
                isChosen={state.isToday}
                onClick={state.onTodayClick}
              />
              <DueChip
                label="Завтра"
                isChosen={state.isTomorrow}
                onClick={state.onTomorrowClick}
              />
              <Popover
                open={state.isDatePickerOpen}
                onOpenChange={state.setIsDatePickerOpen}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-pressed={state.isCustomDate}
                    className={getChipClassName(state.isCustomDate)}
                  >
                    {state.dateLabel}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="center">
                  <Calendar
                    mode="single"
                    selected={state.customDay}
                    onSelect={state.onDateSelect}
                  />
                </PopoverContent>
              </Popover>
              <DueChip
                label="Без срока"
                isChosen={state.isWithoutDue}
                onClick={state.onNoDueClick}
              />
            </div>
          </div>
          <div className={GROUP_ROWS}>
            <PropRow label="Кто делает">
              <PeoplePicker
                projectId={props.projectId}
                value={state.assignees}
                disabled={state.isPending}
                onChange={state.setAssignees}
              />
            </PropRow>
            {state.hasMedia && (
              <PropRow label="Относится к">
                <MenuSelect
                  label="Относится к"
                  className="max-w-full"
                  value={state.mediaValue}
                  options={state.mediaOptions}
                  disabled={state.isPending}
                  onChange={state.setMediaValue}
                />
              </PropRow>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={state.isPending}
              onClick={props.onClose}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={state.isSubmitDisabled}>
              Создать
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
