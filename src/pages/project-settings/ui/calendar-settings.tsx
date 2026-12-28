import { useId } from 'react';
import type { ReactNode } from 'react';
import { GROUP_ROWS } from '@/shared/constants';
import { Label, Switch } from '@/shared/ui';
import { useCalendarSettings } from '../hooks/use-calendar-settings';
import type { CalendarSettingsProps } from '../types/calendar-settings';

/** Календарь проекта: общий для всех направлений, поэтому включается в "Общем" */
export function CalendarSettings(props: CalendarSettingsProps): ReactNode {
  const id = useId();
  const { isEnabled, isDisabled, onChange } = useCalendarSettings(props);

  return (
    <div className={GROUP_ROWS}>
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <Label htmlFor={id}>Календарь</Label>
        <Switch
          id={id}
          checked={isEnabled}
          disabled={isDisabled}
          onCheckedChange={onChange}
        />
      </div>
    </div>
  );
}
