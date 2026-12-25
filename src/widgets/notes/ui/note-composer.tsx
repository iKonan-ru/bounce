import { AudioLines, ImagePlus, Mic, Eye, EyeOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { NoteVisibility } from '@/entities/note';
import { MarkupToolbar } from '@/features/markup';
import { NoteVisibilityMenu } from '@/features/note-visibility';
import { IMAGE_ACCEPT, AUDIO_ACCEPT } from '@/shared/constants';
import {
  Textarea,
  Progress,
  Button,
  FileDropZone,
  Collapse,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { NOTE_TEXT_MAX_LENGTH } from '../constants/note-composer';
import { useNoteComposer } from '../hooks/use-note-composer';
import type { NoteComposerProps } from '../types/note-composer';
import { ChosenFiles } from './chosen-files';
import { VoiceRecorderBar } from './voice-recorder-bar';

/**
 * Новая заметка: текст с оформлением и упоминаниями, картинки и аудио
 *
 * Без сети - в очередь на устройстве (entities/note/store/outbox.ts); недописанный текст - черновик в localStorage
 */
export function NoteComposer({ scope }: NoteComposerProps): ReactNode {
  const {
    authorId,
    sharing,
    visibilityLabel,
    onVisibilitySave,
    canAttachFiles,
    canRecord,
    voice,
    textRef,
    imageInputRef,
    audioInputRef,
    textareaId,
    text,
    images,
    audio,
    setImages,
    setAudio,
    isBusy,
    hasContent,
    isUploading,
    progressPercent,
    showToolbar,
    submitLabel,
    formClassName,
    mentionsMenu,
    onMarkupAction,
    onTextSelect,
    handleSubmit,
    onFormFocus,
    onFormBlur,
    onTextChange,
    onTextPaste,
    onTextKeyDown,
    onFilesDrop,
    onImagesInputChange,
    onAudioInputChange,
    onImageClick,
    onAudioClick,
    onVoiceClick,
  } = useNoteComposer(scope);

  const VisibilityIcon =
    sharing.visibility === NoteVisibility.private ? EyeOff : Eye;
  const isFileDropDisabled = isBusy || !canAttachFiles || voice.isRecording;
  const visibilityAriaLabel = `Кто видит заметку: ${visibilityLabel}`;
  const fileAccept = `${IMAGE_ACCEPT},${AUDIO_ACCEPT}`;

  return (
    <FileDropZone
      accept={fileAccept}
      onFiles={onFilesDrop}
      isDisabled={isFileDropDisabled}
    >
      <form
        onSubmit={handleSubmit}
        onFocus={onFormFocus}
        onBlur={onFormBlur}
        className={formClassName}
      >
        <label htmlFor={textareaId} className="sr-only">
          Новая заметка
        </label>
        <Textarea
          ref={textRef}
          id={textareaId}
          rows={1}
          maxLength={NOTE_TEXT_MAX_LENGTH}
          placeholder="Написать заметку"
          value={text}
          disabled={isBusy}
          onChange={onTextChange}
          onPaste={onTextPaste}
          onSelect={onTextSelect}
          onKeyDown={onTextKeyDown}
          className="max-h-80 min-h-12 resize-none rounded-none border-0 bg-transparent px-4 py-3 shadow-none focus-visible:ring-0 dark:bg-transparent disabled:bg-transparent dark:disabled:bg-transparent"
        />
        {mentionsMenu}
        <ChosenFiles
          images={images}
          audio={audio}
          disabled={isBusy}
          onImagesChange={setImages}
          onAudioChange={setAudio}
        />
        {isUploading && (
          <Progress
            className="mx-4 mb-2 w-auto"
            value={progressPercent}
            aria-label="Загрузка файлов"
          />
        )}
        <Collapse isOpen={showToolbar}>
          <MarkupToolbar
            onAction={onMarkupAction}
            disabled={isBusy}
            className="px-2"
          />
        </Collapse>
        {voice.isRecording && (
          <VoiceRecorderBar
            seconds={voice.seconds}
            onStop={voice.onStop}
            onCancel={voice.onCancel}
          />
        )}
        <div
          className={cn('flex flex-wrap items-center gap-0.5 px-1.5 pb-1.5', {
            hidden: voice.isRecording,
          })}
        >
          {canAttachFiles && (
            <>
              <input
                ref={imageInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                hidden
                onChange={onImagesInputChange}
              />
              <input
                ref={audioInputRef}
                type="file"
                accept={AUDIO_ACCEPT}
                multiple
                hidden
                onChange={onAudioInputChange}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={onImageClick}
                className="h-9 text-dim"
              >
                <ImagePlus data-icon="inline-start" />
                Картинка
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={onAudioClick}
                className="h-9 text-dim"
              >
                <AudioLines data-icon="inline-start" />
                Аудио
              </Button>
              {canRecord && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy || voice.isStarting}
                  onClick={onVoiceClick}
                  className="h-9 text-dim"
                >
                  <Mic data-icon="inline-start" />
                  {/* на самом узком экране подпись не помещается в строку */}
                  <span className="max-[345px]:sr-only">Голос</span>
                </Button>
              )}
            </>
          )}
          {scope.project ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isBusy}
                  aria-label={visibilityAriaLabel}
                  title={visibilityAriaLabel}
                  className="ml-auto size-9 text-dim"
                >
                  <VisibilityIcon className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <NoteVisibilityMenu
                  projectId={scope.project}
                  authorId={authorId}
                  value={sharing}
                  onSave={onVisibilitySave}
                  isBusy={isBusy}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <span className="ml-auto px-2 text-xs text-dim">Только я</span>
          )}
        </div>
        {hasContent && !voice.isRecording && (
          <div className="flex justify-end px-2 pb-2">
            <Button
              type="submit"
              size="sm"
              className="ml-auto h-9 px-3"
              disabled={isBusy}
            >
              {submitLabel}
            </Button>
          </div>
        )}
      </form>
    </FileDropZone>
  );
}
