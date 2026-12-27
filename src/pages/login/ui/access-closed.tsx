import type { ReactNode } from 'react';
import { Button, Screen } from '@/shared/ui';
import { ACCESS_CLOSED_TEXT } from '../constants/login';
import type { AccessClosedProps } from '../types/login';
import { LockArt } from './lock-art';

/** Человеку закрыли доступ: почему и что делать вместо молчаливой формы входа */
export function AccessClosed({
  state,
  onOtherLoginClick,
}: AccessClosedProps): ReactNode {
  const { title, text } = ACCESS_CLOSED_TEXT[state];

  return (
    <Screen art={<LockArt />} title={title} text={text}>
      <Button size="lg" variant="secondary" onClick={onOtherLoginClick}>
        Войти под другим логином
      </Button>
    </Screen>
  );
}
