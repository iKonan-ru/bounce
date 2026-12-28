import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { DocumentRow, LocalImage } from '@/entities/note';
import { AudioPlayer } from '@/features/player';
import {
  getTranscriptionStatus,
  ModelDialog,
  TranscriptionButton,
} from '@/features/transcription';
import { getFileKey } from '@/shared/utils';
import type {
  ChosenAudioProps,
  ChosenFileProps,
  ChosenFilesProps,
  RemoveButtonProps,
} from '../types/chosen-files';
import { checkIsVoiceNote } from '../utils/voice';

/** Файлы без файла под номером index */
function getFilesWithout(files: readonly File[], index: number): File[] {
  return files.filter((_file, fileIndex) => fileIndex !== index);
}

/** Выбранная картинка: превью и кнопка "убрать" */
function ChosenImage({
  file,
  index,
  files,
  disabled,
  onFilesChange,
}: ChosenFileProps): ReactNode {
  const removeLabel = `Убрать ${file.name}`;
  const onRemoveClick = (): void => {
    onFilesChange(getFilesWithout(files, index));
  };

  return (
    <div className="relative aspect-square overflow-hidden rounded-md bg-groove">
      <LocalImage file={file} />
      <RemoveButton
        label={removeLabel}
        disabled={disabled}
        onClick={onRemoveClick}
      />
    </div>
  );
}

/** Выбранное или записанное аудио: можно прослушать до отправки и убрать, а голос - расшифровать */
function ChosenAudio({
  file,
  index,
  files,
  disabled,
  transcription,
  onFilesChange,
}: ChosenAudioProps): ReactNode {
  const onRemove = (): void => {
    onFilesChange(getFilesWithout(files, index));
  };
  const canTranscribe = transcription.canTranscribe && checkIsVoiceNote(file);
  const isActive = transcription.active?.source === file;
  const onTranscribeClick = (): void => {
    transcription.onStart(file);
  };

  return (
    <li>
      <AudioPlayer
        source={file}
        name={file.name}
        onRemove={disabled ? undefined : onRemove}
        status={isActive ? getTranscriptionStatus(transcription) : undefined}
        action={
          canTranscribe && (
            <TranscriptionButton
              transcription={transcription}
              isActive={isActive}
              disabled={disabled}
              onClick={onTranscribeClick}
            />
          )
        }
      />
    </li>
  );
}

/** Выбранный документ: имя, размер и кнопка "убрать" */
function ChosenDocument({
  file,
  index,
  files,
  disabled,
  onFilesChange,
}: ChosenFileProps): ReactNode {
  const onRemove = (): void => {
    onFilesChange(getFilesWithout(files, index));
  };

  return (
    <li>
      <DocumentRow
        name={file.name}
        size={file.size}
        onRemove={disabled ? undefined : onRemove}
      />
    </li>
  );
}

/** Выбранные для новой заметки файлы: картинки, записи и документы, каждый можно убрать */
export function ChosenFiles({
  images,
  audio,
  documents,
  transcription,
  disabled,
  onImagesChange,
  onAudioChange,
  onDocumentsChange,
}: ChosenFilesProps): ReactNode {
  const hasImages = images.length > 0;
  const hasAudio = audio.length > 0;
  const hasDocuments = documents.length > 0;
  const hasFiles = hasImages || hasAudio || hasDocuments;

  if (!hasFiles) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 px-4 pb-2">
      {hasImages && (
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
          {images.map((file, index) => {
            const fileKey = getFileKey(file);

            return (
              <ChosenImage
                key={fileKey}
                file={file}
                index={index}
                files={images}
                disabled={disabled}
                onFilesChange={onImagesChange}
              />
            );
          })}
        </div>
      )}
      {hasAudio && (
        <ul className="flex flex-col gap-2">
          {audio.map((file, index) => {
            const fileKey = getFileKey(file);

            return (
              <ChosenAudio
                key={fileKey}
                file={file}
                index={index}
                files={audio}
                transcription={transcription}
                disabled={disabled}
                onFilesChange={onAudioChange}
              />
            );
          })}
        </ul>
      )}
      {hasDocuments && (
        <ul className="flex flex-col gap-2">
          {documents.map((file, index) => (
            <ChosenDocument
              key={getFileKey(file)}
              file={file}
              index={index}
              files={documents}
              disabled={disabled}
              onFilesChange={onDocumentsChange}
            />
          ))}
        </ul>
      )}
      <ModelDialog transcription={transcription} />
    </div>
  );
}

/** Кнопка "убрать" в углу превью картинки */
function RemoveButton({
  label,
  onClick,
  disabled,
}: RemoveButtonProps): ReactNode {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"
    >
      <X className="size-4" />
    </button>
  );
}
