import type { ReactNode } from 'react';
import { GROUP_ROWS } from '@/shared/constants';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  MenuSelect,
  PropRow,
  Segmented,
  Textarea,
} from '@/shared/ui';
import { POST_TEXT_MAX_LENGTH, STATUS_OPTIONS } from '../constants/post-dialog';
import { PUBLICATION_TITLE_MAX_LENGTH } from '../constants/publication';
import { useNewPublicationDialog } from '../hooks/use-new-publication-dialog';
import type { NewPublicationDialogProps } from '../types/publishing';
import { PublicationFieldsEditor } from './publication-fields';

/** Новая публикация видео: ссылка и превью появятся в окне готовой */
export function NewPublicationDialog(
  props: NewPublicationDialogProps
): ReactNode {
  const state = useNewPublicationDialog(props);
  const { fields, isPending } = state;

  return (
    <Dialog open onOpenChange={state.onOpenChange}>
      <DialogContent showCloseButton={!isPending} className="sm:max-w-[600px]">
        <form onSubmit={state.onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Новая публикация</DialogTitle>
          </DialogHeader>
          <div>
            <Label htmlFor="new-publication-title" className="sr-only">
              Что публикуем
            </Label>
            <Input
              id="new-publication-title"
              autoFocus
              autoComplete="off"
              placeholder="Что публикуем"
              maxLength={PUBLICATION_TITLE_MAX_LENGTH}
              value={fields.title}
              onChange={state.onTitleChange}
              disabled={isPending}
            />
          </div>
          <Segmented
            label="Статус"
            options={STATUS_OPTIONS}
            value={state.status}
            onChange={state.setStatus}
            disabled={isPending}
            className="grid grid-cols-2 sm:flex"
          />
          {!props.videoId && (
            <div className={GROUP_ROWS}>
              <PropRow label="Видео">
                <MenuSelect
                  label="Видео публикации"
                  value={state.videoId}
                  isDim={state.videoId === ''}
                  options={state.videoOptions}
                  onChange={state.setVideoId}
                  disabled={isPending}
                />
              </PropRow>
            </div>
          )}
          <PublicationFieldsEditor
            projectId={props.projectId}
            account={fields.account}
            schedule={fields}
            assignee={state.assignee}
            disabled={isPending}
            onAccountChange={state.onAccountChange}
            onDateChange={state.onDateChange}
            onTimeChange={state.onTimeChange}
            onAssigneeChange={state.setAssignee}
          />
          <div>
            <Label htmlFor="new-publication-text" className="sr-only">
              Описание
            </Label>
            <Textarea
              id="new-publication-text"
              rows={3}
              maxLength={POST_TEXT_MAX_LENGTH}
              placeholder="Описание, хэштеги"
              value={fields.text}
              onChange={state.onTextChange}
              disabled={isPending}
              className="min-h-24"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={props.onClose}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={state.isSubmitDisabled}>
              Создать
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
