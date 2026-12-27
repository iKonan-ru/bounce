import type { ReactNode } from 'react';
import { FACTS_SEPARATOR } from '../constants/page';
import type { HeaderStatusProps } from '../types/header-status';
import { MenuSelect } from './menu-select';

/** Статус песни, видео или задачи под названием: меняется на месте, без страницы настроек */
export function HeaderStatus<Value extends string>({
  label,
  value,
  options,
  facts = [],
  isBusy = false,
  onChange,
}: HeaderStatusProps<Value>): ReactNode {
  if (!onChange) {
    const statusLabel = options.find((option) => option.value === value)?.label;

    return [statusLabel, ...facts].filter(Boolean).join(FACTS_SEPARATOR);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <MenuSelect
        label={label}
        value={value}
        options={options}
        onChange={onChange}
        disabled={isBusy}
        align="start"
        // подпись - вровень с названием над ней
        className="mr-0 -ml-2 text-ink disabled:opacity-100"
      />
      {facts.length > 0 && <span>{facts.join(FACTS_SEPARATOR)}</span>}
    </div>
  );
}
