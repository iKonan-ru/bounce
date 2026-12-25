import { AudioLines, Mic } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AudioFileIconProps } from '../types/voice-recorder';
import { checkIsVoiceNote } from '../utils/voice';

/** Значок аудиофайла: у голосовой заметки - микрофон */
export function AudioFileIcon({ file }: AudioFileIconProps): ReactNode {
  const Icon = checkIsVoiceNote(file) ? Mic : AudioLines;

  return <Icon className="size-3.5 shrink-0 text-dim" />;
}
