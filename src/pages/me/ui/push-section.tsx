import type { ReactNode } from 'react';
import { useId } from 'react';
import { usePush } from '@/features/push';
import { GROUP_ROWS } from '@/shared/constants';
import { PushState } from '@/shared/types';
import { Label, Section, Switch } from '@/shared/ui';
import { PUSH_HINT } from '../constants/me';

/** Уведомления: переключатель для этого устройства, а если включить нельзя - что сделать */
export function PushSection(): ReactNode {
  const id = useId();
  const { state, isBusy, onEnabledChange } = usePush();
  const isOn = state === PushState.On;
  const canChange = isOn || state === PushState.Off;

  return (
    <Section title="Уведомления">
      <div className={GROUP_ROWS}>
        <div className="flex items-center gap-4 px-4 py-3">
          <div className="flex-1">
            <Label htmlFor={id} className="text-base font-normal">
              На этом устройстве
            </Label>
            <p id={`${id}-hint`} className="mt-0.5 text-sm text-dim">
              {PUSH_HINT[state ?? PushState.Off]}
            </p>
          </div>
          <Switch
            id={id}
            aria-describedby={`${id}-hint`}
            checked={isOn}
            disabled={isBusy || !canChange}
            onCheckedChange={onEnabledChange}
          />
        </div>
      </div>
    </Section>
  );
}
