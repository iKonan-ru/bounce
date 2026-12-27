import { useCallback, useEffect, useState } from 'react';
import { projectsQuery } from '@/entities/project';
import { checkIsServerUnavailable } from '@/shared/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CONNECTION_CHECK_MS,
  CONNECTION_WAIT_MS,
} from '../constants/connection';
import type { UseConnectionResult } from '../types/connection';

/**
 * Связь с сервером при пустом кэше устройства
 *
 * Список проектов нужен любой странице. Пока он есть хотя бы с прошлого раза, приложение работает и
 * без сети; нет ни его, ни связи - показывать нечего
 */
export function useConnection(): UseConnectionResult {
  const client = useQueryClient();
  const { data, error, refetch } = useQuery(projectsQuery);
  // повтор сбрасывает ошибку запроса, а экран до ответа должен остаться
  const [hasFailed, setHasFailed] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const isEmpty = data === undefined;
  const isLost = isEmpty && hasFailed;

  if (!hasFailed && isEmpty && checkIsServerUnavailable(error)) {
    setHasFailed(true);
  }

  useEffect(() => {
    if (!isEmpty || hasFailed) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setHasFailed(true);
    }, CONNECTION_WAIT_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [isEmpty, hasFailed]);

  /** Зависший запрос сам не закончится: он отменяется, и отправляется новый */
  const checkConnection = useCallback(async (): Promise<void> => {
    await client.cancelQueries({
      queryKey: projectsQuery.queryKey,
      exact: true,
    });
    await refetch();
  }, [client, refetch]);

  useEffect(() => {
    if (!isLost) {
      return undefined;
    }

    const timer = setInterval(() => {
      void checkConnection();
    }, CONNECTION_CHECK_MS);

    return () => {
      clearInterval(timer);
    };
  }, [isLost, checkConnection]);

  const onRetryClick = (): void => {
    setIsChecking(true);
    const stopChecking = (): void => {
      setIsChecking(false);
    };
    const timer = setTimeout(stopChecking, CONNECTION_WAIT_MS);
    void checkConnection().finally(() => {
      clearTimeout(timer);
      stopChecking();
    });
  };

  return { isLost, isChecking, onRetryClick };
}
