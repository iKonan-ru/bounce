import type { ReactNode } from 'react';
import { AudioPlayer } from '@/features/player';
import {
  getTranscriptionStatus,
  ModelDialog,
  TranscriptionButton,
} from '@/features/transcription';
import { Collapse } from '@/shared/ui';
import { useNoteAudioPlayer } from '../hooks/use-note-audio-player';
import type { NoteAudioPlayerProps } from '../types/note-item';

/** Плеер аудио заметки; у голосовой сбоку значок расшифровки, текст раскрывается под записью */
export function NoteAudioPlayer(props: NoteAudioPlayerProps): ReactNode {
  const { note, fileName } = props;
  const {
    name,
    transcription,
    transcript,
    isTextOpen,
    canTranscribe,
    onTranscriptionClick,
  } = useNoteAudioPlayer(props);

  return (
    <>
      <AudioPlayer
        source={{ record: note, name: fileName }}
        name={name}
        // для системы, что играет: теги MP3, иначе имя файла
        shouldReadTags
        status={getTranscriptionStatus(transcription)}
        action={
          canTranscribe && (
            <TranscriptionButton
              transcription={transcription}
              isActive={transcription.active !== null}
              isOpen={isTextOpen}
              hasText={Boolean(transcript)}
              onClick={onTranscriptionClick}
            />
          )
        }
      >
        {transcript && (
          <Collapse isOpen={isTextOpen}>
            <p className="px-2 pt-1.5 pb-1 text-sm break-words whitespace-pre-line">
              {transcript}
            </p>
          </Collapse>
        )}
      </AudioPlayer>
      <ModelDialog transcription={transcription} />
    </>
  );
}
