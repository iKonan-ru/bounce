import type { ReactNode } from 'react';
import { PeoplePicker } from '@/entities/project';
import { getTimezoneLabel } from '@/entities/video-post';
import { GROUP_ROWS } from '@/shared/constants';
import { DateField, Input, MenuSelect, PropRow } from '@/shared/ui';
import { usePublicationFields } from '../hooks/use-publication-fields';
import type { PublicationFieldsProps } from '../types/publishing';

/** Свойства публикации видео: где, когда и кто; зона определяется устройством, без лишнего выбора */
export function PublicationFieldsEditor(
  props: PublicationFieldsProps
): ReactNode {
  const { projectId, account, schedule, assignee, disabled, children } = props;
  const {
    accountOptions,
    time,
    onTimeInput,
    onTimeFocus,
    onTimeBlur,
    onPeopleChange,
  } = usePublicationFields(props);

  return (
    <div className={GROUP_ROWS}>
      <PropRow label="Аккаунт">
        <MenuSelect
          label="Аккаунт публикации"
          value={account}
          isDim={account === ''}
          options={accountOptions}
          onChange={props.onAccountChange}
          disabled={disabled}
        />
      </PropRow>
      <PropRow label="Дата">
        <DateField
          isQuiet
          disabled={disabled}
          value={schedule.date}
          placeholder="Без даты"
          onChange={props.onDateChange}
        />
      </PropRow>
      <PropRow label="Время">
        <span className="text-xs text-dim" title={schedule.timezone}>
          {getTimezoneLabel(schedule.timezone, schedule.date)}
        </span>
        <Input
          type="time"
          aria-label="Время публикации"
          value={time}
          onChange={onTimeInput}
          onFocus={onTimeFocus}
          onBlur={onTimeBlur}
          disabled={disabled}
          className="-mr-2 h-9 w-28 border-0 bg-transparent px-2 shadow-none hover:bg-groove/40 focus-visible:bg-groove/40 focus-visible:ring-0 dark:bg-transparent"
        />
      </PropRow>
      <PropRow label="Кто делает">
        <PeoplePicker
          projectId={projectId}
          value={assignee ? [assignee] : []}
          disabled={disabled}
          onChange={onPeopleChange}
        />
      </PropRow>
      {children}
    </div>
  );
}
