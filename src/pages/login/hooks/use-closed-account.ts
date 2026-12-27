import { useState } from 'react';
import {
  AccountState,
  accountStateQuery,
  forgetDroppedUser,
  getDroppedUser,
} from '@/features/auth';
import { useQuery } from '@tanstack/react-query';
import type { UseClosedAccountResult } from '../types/login';

/** Сессию закрыл сервер: узнать, не закрыли ли человеку доступ совсем */
export function useClosedAccount(): UseClosedAccountResult {
  const [userId, setUserId] = useState(getDroppedUser);
  const [isBlocked, setIsBlocked] = useState(false);
  const state = useQuery(accountStateQuery(userId));
  const knownState = isBlocked ? AccountState.Blocked : state.data;

  const onBlocked = (): void => {
    setIsBlocked(true);
  };

  const onOtherLoginClick = (): void => {
    forgetDroppedUser();
    setUserId('');
    setIsBlocked(false);
  };

  return {
    isPending: state.isLoading,
    closedState: knownState === AccountState.Active ? undefined : knownState,
    onBlocked,
    onOtherLoginClick,
  };
}
