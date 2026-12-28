import { useState } from 'react';
import {
  getTranscript,
  saveTranscript,
  useTranscription,
} from '@/features/transcription';
import { useFileUrl } from '@/shared/hooks';
import { getDisplayFileName } from '@/shared/utils';
import type {
  NoteAudioPlayerProps,
  UseNoteAudioPlayerResult,
} from '../types/note-item';
import { checkIsVoiceName } from '../utils/voice';

/** Аудио отправленной заметки; голос можно расшифровать и прочитать под записью */
export function useNoteAudioPlayer({
  note,
  fileName,
  index,
}: NoteAudioPlayerProps): UseNoteAudioPlayerResult {
  const getFileUrl = useFileUrl();
  const url = getFileUrl(note, fileName);
  // имя - как у файла на диске автора, иначе имя на сервере
  const name = note.audio_names?.[index] || getDisplayFileName(fileName);
  const transcriptKey = `${note.id}/${fileName}`;
  const [isTextOpen, setIsTextOpen] = useState(false);
  const transcription = useTranscription({
    onFinish: (text) => {
      saveTranscript(transcriptKey, text);
      setIsTextOpen(true);
    },
  });
  const transcript = getTranscript(transcriptKey);

  return {
    name,
    transcription,
    transcript,
    isTextOpen,
    canTranscribe:
      transcription.canTranscribe && checkIsVoiceName(name) && Boolean(url),
    onTranscriptionClick: () => {
      if (transcript) {
        setIsTextOpen(!isTextOpen);

        return;
      }

      if (url) {
        transcription.onStart(url);
      }
    },
  };
}
