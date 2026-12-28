import type { ReactNode } from 'react';
import { ConfirmDialog } from '@/shared/ui';
import { SPEECH_SIZE_LABEL } from '../constants/speech-files';
import type { ModelDialogProps } from '../types/transcription';

/** Перед первой расшифровкой: сколько скачается */
export function ModelDialog({ transcription }: ModelDialogProps): ReactNode {
  return (
    <ConfirmDialog
      open={transcription.isAsking}
      onOpenChange={transcription.onAskingChange}
      title={`Скачать ${SPEECH_SIZE_LABEL}?`}
      description="Это нужно один раз, дальше расшифровка работает и без интернета. Запись остаётся на этом устройстве, пока вы не отправите заметку."
      confirmLabel="Скачать"
      isDestructive={false}
      onConfirm={transcription.onDownloadConfirm}
    />
  );
}
