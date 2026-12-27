import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useIsOnline } from '@/shared/hooks';
import { Button, Screen } from '@/shared/ui';
import { NO_INTERNET, NO_SERVER } from '../constants/connection';
import type { ConnectionLostProps } from '../types/connection';
import { UnpluggedArt } from './unplugged-art';

/** Связи нет, а на устройстве ничего не сохранено: экран вместо приложения */
export function ConnectionLost({
  isChecking,
  onRetryClick,
}: ConnectionLostProps): ReactNode {
  const isOnline = useIsOnline();
  const { title, text } = isOnline ? NO_SERVER : NO_INTERNET;

  return (
    <Screen art={<UnpluggedArt />} title={title} text={text}>
      <Button size="lg" disabled={isChecking} onClick={onRetryClick}>
        <RotateCw
          data-icon="inline-start"
          className={isChecking ? 'animate-spin' : undefined}
        />
        {isChecking ? 'Проверяем' : 'Проверить снова'}
      </Button>
    </Screen>
  );
}
