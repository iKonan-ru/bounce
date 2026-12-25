import { useState } from 'react';
import { toast } from 'sonner';
import {
  checkCanOfferInstall,
  checkCanOfferPush,
  declinePushOffer,
  enablePush,
  getErrorText,
} from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { PushState } from '@/shared/types';
import type { UsePushOfferResult } from '../types/push';

/** Предложение включить уведомления: пока человек не ответил */
export function usePushOffer(): UsePushOfferResult {
  const meId = useMe()?.id ?? '';
  const [needsInstall] = useState(() => checkCanOfferInstall(meId));
  const [isShown, setIsShown] = useState(
    () => needsInstall || checkCanOfferPush(meId)
  );
  const [isBusy, setIsBusy] = useState(false);

  const onEnableClick = (): void => {
    // без промежуточных шагов: Safari показывает запрос только прямо по нажатию
    const change = enablePush(meId);
    setIsBusy(true);
    void change
      .then((state) => {
        if (state === PushState.On) {
          toast.success('Уведомления включены');
        } else if (state === PushState.Denied) {
          toast('Уведомления запрещены. Включить их можно в профиле.');
        }

        // системный запрос закрыли без ответа - предложение остаётся
        setIsShown(state === PushState.Off);
      })
      .catch((error: unknown) => {
        toast.error(getErrorText(error, 'Не удалось включить уведомления'));
      })
      .finally(() => {
        setIsBusy(false);
      });
  };

  return {
    isShown,
    needsInstall,
    isBusy,
    onEnableClick,
    onDeclineClick: () => {
      declinePushOffer(meId);
      setIsShown(false);
    },
  };
}
