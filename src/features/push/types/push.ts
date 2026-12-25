import type { PushState } from '@/shared/types';

/** Состояние и действия переключателя уведомлений */
export interface UsePushResult {
  /** Пока не узнали - undefined */
  state: PushState | undefined;
  isBusy: boolean;
  onEnabledChange: (isEnabled: boolean) => void;
}

/** Состояние и действия карточки с предложением */
export interface UsePushOfferResult {
  isShown: boolean;
  isBusy: boolean;
  onEnableClick: () => void;
  onDeclineClick: () => void;
}
