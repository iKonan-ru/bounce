import type { ReactNode } from 'react';
import type { SpeechToTextIconProps } from '../types/transcription';

/** Значок "в текст": стрелка и буква А, как у голосовых сообщений в Telegram */
export function SpeechToTextIcon({
  className,
}: SpeechToTextIconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M1.5 12h8M6.5 8.5 10 12l-3.5 3.5" />
      <path d="m12.5 18.5 5-13 5 13M14.2 14.2h6.6" />
    </svg>
  );
}
