import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  disablePush,
  enablePush,
  getErrorText,
  getPushState,
} from '@/shared/api';
import { useMe } from '@/shared/hooks';
import type { PushState } from '@/shared/types';
import type { UsePushResult } from '../types/push';

/** Уведомления на этом устройстве; после возвращения из настроек телефона - заново */
export function usePush(): UsePushResult {
  const meId = useMe()?.id ?? '';
  const [state, setState] = useState<PushState>();
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const refresh = (): void => {
      if (document.visibilityState === 'visible') {
        void getPushState(meId).then(setState);
      }
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);

    return () => {
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [meId]);

  const onEnabledChange = (isEnabled: boolean): void => {
    // без промежуточных шагов: Safari показывает запрос только прямо по нажатию
    const change = isEnabled ? enablePush(meId) : disablePush(meId);
    setIsBusy(true);
    void change
      .then(setState)
      .catch((error: unknown) => {
        toast.error(getErrorText(error, 'Не удалось изменить уведомления'));
      })
      .finally(() => {
        setIsBusy(false);
      });
  };

  return { state, isBusy, onEnabledChange };
}
