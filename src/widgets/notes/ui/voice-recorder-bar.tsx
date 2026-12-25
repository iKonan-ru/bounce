import type { ReactNode } from 'react';
import { formatTime } from '@/features/player';
import { Button } from '@/shared/ui';
import type { VoiceRecorderBarProps } from '../types/voice-recorder';

/** Идёт запись: время и что с ней сделать; стоит на месте кнопок формы */
export function VoiceRecorderBar({
  seconds,
  onStop,
  onCancel,
}: VoiceRecorderBarProps): ReactNode {
  return (
    <div className="flex items-center gap-2 pr-2 pb-1.5 pl-4">
      <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-led-red" />
      <span role="status" className="sr-only">
        Идёт запись
      </span>
      <span className="text-sm tabular-nums">{formatTime(seconds)}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onCancel}
        className="ml-auto h-9 text-dim"
      >
        Отмена
      </Button>
      {/* autoFocus: кнопка "Голос", на которой был фокус, исчезла */}
      <Button
        type="button"
        size="sm"
        autoFocus
        onClick={onStop}
        className="h-9 px-3"
      >
        Готово
      </Button>
    </div>
  );
}
