import type { ReactNode } from 'react';
import { useId } from 'react';
import { getShortDayLabel, WEEKDAY_LABEL, WEEKDAYS } from '@/entities/event';
import { GROUP_ROWS } from '@/shared/constants';
import {
  Button,
  DateField,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  MenuSelect,
  PropRow,
  Switch,
  Textarea,
} from '@/shared/ui';
import { cn, convertPbDateToDay } from '@/shared/utils';
import {
  REPEAT_OPTIONS,
  TEXT_MAX_LENGTH,
  TIME_INPUT_CLASS_NAME,
  TITLE_MAX_LENGTH,
} from '../constants/event-form';
import { useEventForm } from '../hooks/use-event-form';
import type {
  EventFormDialogProps,
  WeekdayButtonProps,
} from '../types/event-form';
import { EventPeoplePicker } from './event-people-picker';
import { RemindersField } from './reminders-field';
import { ScopeDialog } from './scope-dialog';
import { UnreachableNote } from './unreachable-note';

/** День недели в повторе */
function WeekdayButton({
  weekday,
  isChosen,
  onToggle,
}: WeekdayButtonProps): ReactNode {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={() => onToggle(weekday)}
      className={cn(
        'h-10 min-w-0 flex-1 rounded-lg capitalize ring-1 transition-colors ring-inset',
        {
          'bg-primary font-medium text-primary-foreground ring-transparent':
            isChosen,
          'text-dim ring-border hover:text-ink': !isChosen,
        }
      )}
    >
      {WEEKDAY_LABEL[weekday]}
    </button>
  );
}

/** Новое событие или правка: всё сохраняется одной кнопкой */
export function EventFormDialog(props: EventFormDialogProps): ReactNode {
  const { projectId, occurrence, onClose } = props;
  const id = useId();
  const state = useEventForm(props);
  const { draft, isEditing, isPending } = state;
  const minDay = convertPbDateToDay(draft.day);
  const onOpenChange = (isOpen: boolean): void => {
    if (!isOpen && !isPending) {
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!isPending}
        className="sm:max-w-md"
        // нажатие мимо не должно стирать набранное
        onInteractOutside={(event) => event.preventDefault()}
        // при правке клавиатура телефона сразу не нужна
        onOpenAutoFocus={(event) => {
          if (isEditing) {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }
        }}
      >
        <form onSubmit={state.onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? 'Изменить событие' : 'Новое событие'}
            </DialogTitle>
          </DialogHeader>
          <Input
            aria-label="Что будет"
            placeholder="Что будет"
            autoComplete="off"
            maxLength={TITLE_MAX_LENGTH}
            value={draft.title}
            onChange={state.onTitleChange}
            disabled={isPending}
          />
          <div className={GROUP_ROWS}>
            <PropRow label={draft.isAllDay ? 'Начало' : 'Дата'}>
              <DateField
                value={draft.day}
                label={getShortDayLabel(draft.day)}
                isClearable={false}
                disabled={isPending}
                onChange={state.onDayChange}
              />
            </PropRow>
            {draft.isAllDay ? (
              <PropRow label="Конец">
                <DateField
                  value={draft.endDay}
                  label={getShortDayLabel(draft.endDay)}
                  isClearable={false}
                  minDay={minDay}
                  disabled={isPending}
                  onChange={state.onEndDayChange}
                />
              </PropRow>
            ) : (
              <PropRow label="Время">
                <Input
                  type="time"
                  aria-label="Начало"
                  value={draft.startTime}
                  onChange={state.onStartTimeChange}
                  disabled={isPending}
                  className={TIME_INPUT_CLASS_NAME}
                />
                <span className="text-dim">до</span>
                <Input
                  type="time"
                  aria-label="Конец"
                  value={draft.endTime}
                  onChange={state.onEndTimeChange}
                  disabled={isPending}
                  className={cn(TIME_INPUT_CLASS_NAME, '-mr-2')}
                />
              </PropRow>
            )}
            <PropRow label="Весь день">
              <Switch
                aria-label="Весь день"
                checked={draft.isAllDay}
                disabled={isPending}
                onCheckedChange={state.onAllDayChange}
              />
            </PropRow>
          </div>
          {state.isOvernight && (
            <p className="-mt-2 px-1 text-dim">Закончится на следующий день.</p>
          )}
          {state.isSameTime && (
            <p role="status" className="-mt-2 px-1 text-led-red">
              Начало и конец совпадают.
            </p>
          )}
          {state.timezoneLabel && (
            <p className="-mt-2 px-1 text-dim">
              Время по часовому поясу события: {state.timezoneLabel}.
            </p>
          )}
          <div className={GROUP_ROWS}>
            <PropRow label="Повтор">
              <MenuSelect
                label="Повтор"
                value={draft.repeat}
                options={REPEAT_OPTIONS}
                disabled={isPending}
                onChange={state.onRepeatChange}
              />
            </PropRow>
            {state.hasWeekdays && (
              <div
                role="group"
                aria-label="Дни недели"
                className="flex gap-1.25 px-4 py-2.5"
              >
                {WEEKDAYS.map((weekday) => (
                  <WeekdayButton
                    key={weekday}
                    weekday={weekday}
                    isChosen={state.weekdays.includes(weekday)}
                    onToggle={state.onWeekdayToggle}
                  />
                ))}
              </div>
            )}
            {draft.repeat && (
              <PropRow
                label="Повторять до"
                // на узком телефоне выбранная дата встаёт под подпись
                className="flex-wrap gap-y-0 [&>div]:flex-auto"
              >
                <DateField
                  value={draft.until}
                  placeholder="Без конца"
                  minDay={minDay}
                  disabled={isPending}
                  onChange={state.onUntilChange}
                />
              </PropRow>
            )}
          </div>
          <div className={GROUP_ROWS}>
            <PropRow label="Участники">
              <EventPeoplePicker
                projectId={projectId}
                isEveryone={draft.isEveryone}
                value={draft.participants}
                disabled={isPending}
                onEveryoneSelect={state.onEveryoneSelect}
                onPersonToggle={state.onPersonToggle}
              />
            </PropRow>
            <RemindersField
              // своё напоминание у события на весь день вводят иначе
              key={String(draft.isAllDay)}
              value={draft.reminders}
              isAllDay={draft.isAllDay}
              disabled={isPending}
              onChange={state.onRemindersChange}
            />
          </div>
          {draft.reminders.length > 0 && (
            <UnreachableNote
              projectId={projectId}
              isEveryone={draft.isEveryone}
              participants={draft.participants}
            />
          )}
          <div>
            <label htmlFor={`${id}-text`} className="sr-only">
              Подробности
            </label>
            <Textarea
              id={`${id}-text`}
              placeholder="Подробности: адрес, ссылка, что взять"
              maxLength={TEXT_MAX_LENGTH}
              value={draft.text}
              onChange={state.onTextChange}
              disabled={isPending}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={onClose}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={state.isSubmitDisabled}>
              {isEditing ? 'Сохранить' : 'Создать'}
            </Button>
          </DialogFooter>
        </form>
        {state.isChoosingScope && occurrence && (
          <ScopeDialog
            title="Изменить повторяющееся событие"
            day={occurrence.day}
            isOnlyNext={state.isRepeatChanged}
            isBusy={isPending}
            onSelect={state.onScopeSelect}
            onClose={state.onScopeClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
