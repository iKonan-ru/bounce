import { ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type {
  StopIconProps,
  TranscriptionButtonProps,
} from '../types/transcription';
import { getPhaseLabel } from '../utils/status';
import { SpeechToTextIcon } from './speech-to-text-icon';

/** Рамка кнопки, которая заполняется по ходу расшифровки, и квадрат "остановить" */
function StopIcon({ percent }: StopIconProps): ReactNode {
  const frame = { x: 1.25, y: 1.25, width: 29.5, height: 29.5, rx: 7 };

  return (
    <>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        strokeWidth="2.5"
        aria-hidden
        className="absolute inset-0 -rotate-90"
      >
        <rect {...frame} className="stroke-input" />
        <rect
          {...frame}
          pathLength={100}
          strokeDasharray={`${percent} 100`}
          className="stroke-ink transition-[stroke-dasharray] duration-200"
        />
      </svg>
      <span className="size-2.5 rounded-xs bg-ink" />
    </>
  );
}

/** Значок сбоку от голосовой записи: расшифровать, остановить, а у открытого текста - свернуть */
export function TranscriptionButton({
  transcription,
  isActive,
  isOpen = false,
  hasText = false,
  disabled = false,
  onClick,
}: TranscriptionButtonProps): ReactNode {
  const { active, percent, onCancel } = transcription;
  const Icon = isOpen ? ChevronUp : SpeechToTextIcon;
  const idleLabel = hasText ? 'Показать текст' : 'Расшифровать';
  const textLabel = isOpen ? 'Свернуть текст' : idleLabel;
  const label = isActive ? 'Остановить расшифровку' : textLabel;
  // уже готовый текст открывается, даже когда расшифровывается другая запись
  const isBlocked =
    !isActive && !hasText && (active !== null || transcription.isOtherRunning);

  return (
    <>
      <span role="status" className="sr-only">
        {isActive && active ? getPhaseLabel(active.phase) : ''}
      </span>
      <button
        type="button"
        aria-label={label}
        aria-expanded={hasText ? isOpen : undefined}
        title={label}
        disabled={disabled || isBlocked}
        onClick={isActive ? onCancel : onClick}
        className="relative -mr-2 -ml-1 flex size-8 shrink-0 items-center justify-center rounded-lg bg-groove text-ink transition-colors after:absolute after:-inset-1 hover:bg-input disabled:opacity-40"
      >
        {isActive ? (
          <StopIcon percent={percent} />
        ) : (
          <Icon className="size-5" />
        )}
      </button>
    </>
  );
}
