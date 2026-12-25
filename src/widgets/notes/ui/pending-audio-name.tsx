import type { ReactNode } from 'react';
import type { PendingAudioNameProps } from '../types/pending-item';
import { AudioFileIcon } from './audio-file-icon';

/** Имя аудиофайла заметки в очереди */
export function PendingAudioName({ file }: PendingAudioNameProps): ReactNode {
  return (
    <>
      <AudioFileIcon file={file} />
      {file.name}
    </>
  );
}
