import { Bell } from 'lucide-react';
import type { ReactNode } from 'react';
import { GROUP } from '@/shared/constants';
import { Button } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { PUSH_INSTALL_HINT } from '../constants/push';
import { usePushOffer } from '../hooks/use-push-offer';

/**
 * Предложение включить уведомления; системный запрос - только после нажатия
 *
 * В Safari на iPhone включить нельзя: вместо кнопки - как добавить приложение на экран "Домой"
 */
export function PushOffer(): ReactNode {
  const state = usePushOffer();

  if (!state.isShown) {
    return null;
  }

  return (
    <div className={cn(GROUP, 'mb-5 flex gap-3 p-4')}>
      <Bell className="mt-0.5 size-5 shrink-0" />
      <div className="flex-1">
        <p className="font-medium">
          Присылать уведомления о назначениях, упоминаниях и событиях календаря?
        </p>
        {state.needsInstall && (
          <p className="mt-1 text-sm text-dim">{PUSH_INSTALL_HINT}</p>
        )}
        <div className="mt-3 flex gap-1">
          {state.needsInstall ? (
            <Button variant="secondary" onClick={state.onDeclineClick}>
              Понятно
            </Button>
          ) : (
            <>
              <Button disabled={state.isBusy} onClick={state.onEnableClick}>
                Включить
              </Button>
              <Button
                variant="ghost"
                className="text-dim"
                disabled={state.isBusy}
                onClick={state.onDeclineClick}
              >
                Не сейчас
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
