import { ExternalLink, ImagePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { EditableTitle } from '@/features/mentions';
import {
  AutosaveInput,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  ImageSlot,
  ItemDialogFooter,
  PropRow,
  Segmented,
  Textarea,
} from '@/shared/ui';
import { POST_TEXT_MAX_LENGTH, STATUS_OPTIONS } from '../constants/post-dialog';
import { PREVIEW_THUMB } from '../constants/publication';
import { usePublicationDialog } from '../hooks/use-publication-dialog';
import type { PublicationDialogProps } from '../types/publishing';
import { PostStatusDot } from './post-status-dot';
import { PublicationFieldsEditor } from './publication-fields';

/** Публикация видео: то же окно, что у публикации песни, со своими полями */
export function PublicationDialog(props: PublicationDialogProps): ReactNode {
  const { projectId, post, canWork, onClose } = props;
  const state = usePublicationDialog(props);
  const canShowPreview = Boolean(post.preview) || Boolean(state.onPreviewPick);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="gap-4 sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="sr-only">Публикация видео</DialogTitle>
          <div className="flex items-start gap-2 pr-8">
            <span className="flex size-8 shrink-0 items-center justify-center">
              <PostStatusDot post={post} />
            </span>
            <EditableTitle
              id="publication-title"
              label="Что публикуем"
              value={post.title}
              projectId={projectId}
              disabled={!canWork}
              onCommit={state.onTitleCommit}
            />
          </div>
        </DialogHeader>

        <Segmented
          label="Статус"
          options={STATUS_OPTIONS}
          value={post.status}
          onChange={state.onStatusChange}
          disabled={!canWork}
          // на телефоне четыре статуса не влезают в строку: два ряда
          className="grid grid-cols-2 sm:flex"
        />

        <PublicationFieldsEditor
          projectId={projectId}
          account={state.fields.account}
          schedule={state.fields}
          assignee={post.assignees}
          disabled={!canWork}
          onAccountChange={state.onAccountChange}
          onDateChange={state.onDateChange}
          onTimeChange={state.onTimeChange}
          onAssigneeChange={state.onAssigneeChange}
        >
          <PropRow label="Ссылка">
            <AutosaveInput
              id="publication-url"
              label="Ссылка на публикацию"
              value={post.url}
              placeholder="https://..."
              disabled={!canWork}
              normalize={state.getUrlToSave}
              validate={state.checkIsUrlValid}
              onSave={state.onUrlSave}
              className="-mr-2 text-ellipsis"
            />
            {state.publishedUrl && (
              <a
                href={state.publishedUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Открыть публикацию"
                className="-mr-2 ml-2 flex size-8 shrink-0 items-center justify-center rounded-lg text-dim transition-colors hover:bg-groove hover:text-ink"
              >
                <ExternalLink className="size-4" />
              </a>
            )}
          </PropRow>
          {canShowPreview && (
            <PropRow label="Превью" className="py-2">
              <ImageSlot
                record={post}
                file={post.preview || undefined}
                thumb={PREVIEW_THUMB}
                title="Превью публикации"
                placeholder={<ImagePlus className="size-5" />}
                onPick={state.onPreviewPick}
                onRemove={state.onPreviewRemove}
                pending={state.pendingPreview}
                className="h-14 w-24 rounded-lg"
              />
            </PropRow>
          )}
        </PublicationFieldsEditor>

        <div>
          <label htmlFor="publication-text" className="sr-only">
            Описание
          </label>
          <Textarea
            id="publication-text"
            rows={3}
            maxLength={POST_TEXT_MAX_LENGTH}
            disabled={!canWork}
            placeholder="Описание, хэштеги"
            value={state.text}
            onChange={state.onTextChange}
            onFocus={state.onTextFocus}
            onBlur={state.onTextBlur}
            className="min-h-24"
          />
        </div>

        <ItemDialogFooter
          canWork={canWork}
          title={post.title}
          isDeleting={state.isDeleting}
          onDelete={state.onDeleteConfirm}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
