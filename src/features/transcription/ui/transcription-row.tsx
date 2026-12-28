import { Captions } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Progress } from '@/shared/ui';
import type { TranscriptionRowProps } from '../types/transcription';
import { TranscriptionPhase } from '../types/transcription';

/** Под голосовой заметкой: кнопка "Расшифровать", а пока идёт расшифровка - её ход и отмена */
export function TranscriptionRow({
  file,
  transcription,
  disabled,
}: TranscriptionRowProps): ReactNode {
  const { active, percent, doneFiles, onStart, onCancel } = transcription;

  if (active?.file === file) {
    const label =
      active.phase === TranscriptionPhase.Downloading
        ? 'Скачиваю модель'
        : 'Расшифровываю';

    return (
      <div className="relative flex h-10 items-center pb-1 pl-2.5">
        <span role="status" className="sr-only">
          {label}
        </span>
        <span aria-hidden className="text-sm text-dim tabular-nums">
          {label}, {percent}%
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="ml-auto h-9 text-dim"
        >
          Отмена
        </Button>
        <Progress
          value={percent}
          aria-label={label}
          className="absolute inset-x-2.5 bottom-0 w-auto"
        />
      </div>
    );
  }

  const onStartClick = (): void => {
    onStart(file);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled || active !== null}
      onClick={onStartClick}
      className="my-0.5 h-9 text-dim"
    >
      <Captions data-icon="inline-start" />
      {doneFiles.includes(file) ? 'Расшифровать ещё раз' : 'Расшифровать'}
    </Button>
  );
}
