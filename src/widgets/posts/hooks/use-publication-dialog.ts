import type { ChangeEvent } from 'react';
import { toast } from 'sonner';
import type { PostStatus } from '@/entities/post';
import { useAccess } from '@/entities/project';
import { normalizeUrl } from '@/entities/service';
import { getPublicationFields, updateVideoPost } from '@/entities/video-post';
import type { VideoPostPatch } from '@/entities/video-post';
import {
  Collections,
  getCollection,
  getErrorText,
  pb,
  queryKeys,
} from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import { useDraft, useFieldUpload } from '@/shared/hooks';
import { getSafeUrl } from '@/shared/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PREVIEW_THUMB } from '../constants/publication';
import type { PublicationDialogProps } from '../types/publishing';

/** Адрес, как его сохранить: без https:// - дописываем, не ссылку оставляем проверке */
function getUrlToSave(value: string): string {
  return normalizeUrl(value) ?? value.trim();
}

/** Ссылка на вышедшую публикацию: пусто или настоящий адрес */
function checkIsUrlValid(value: string): boolean {
  return value === '' || normalizeUrl(value) !== null;
}

/** Окно публикации видео: каждая правка сохраняется сразу, как у публикации песни */
export function usePublicationDialog({
  projectId,
  post,
  canWork,
  onClose,
}: PublicationDialogProps) {
  const client = useQueryClient();
  const access = useAccess(projectId);
  const fields = getPublicationFields(post);
  const text = useDraft(post.text);
  const preview = useFieldUpload({
    record: post,
    field: 'preview',
    thumbs: [PREVIEW_THUMB],
    refresh: queryKeys.videoPosts.all,
  });

  const onSaveError = (error: unknown): void => {
    toast.error(getErrorText(error, SAVE_FAILED));
  };
  const savePatch = (patch: VideoPostPatch): void => {
    void updateVideoPost(client, post, patch).catch(onSaveError);
  };
  const onPreviewRemove = (): void => {
    void getCollection(pb, Collections.VideoPosts)
      .update(post.id, { preview: '' })
      .then(() =>
        client.invalidateQueries({ queryKey: queryKeys.videoPosts.all })
      )
      .catch(onSaveError);
  };
  const remove = useMutation({
    mutationFn: () => getCollection(pb, Collections.VideoPosts).delete(post.id),
    onSuccess: async () => {
      onClose();
      await client.invalidateQueries({ queryKey: queryKeys.videoPosts.all });
    },
    onError: (error) => {
      toast.error(
        getErrorText(error, 'Публикация не удалена: проверьте соединение')
      );
    },
  });
  // дата, время и зона - одно значение: зона берётся у того, кто назначил срок
  const saveSchedule = (patch: VideoPostPatch): void => {
    const { anchor, date, time, timezone, offset } = fields;
    savePatch({ anchor, date, time, timezone, offset, ...patch });
  };
  const canUpload = canWork && access.canUploadFiles;

  return {
    fields,
    text: text.draft,
    publishedUrl: getSafeUrl(post.url),
    pendingPreview: preview.pending,
    isDeleting: remove.isPending,
    getUrlToSave,
    checkIsUrlValid,
    onTitleCommit: (title: string): void => savePatch({ title }),
    onStatusChange: (status: PostStatus): void => savePatch({ status }),
    onAccountChange: (account: string): void => savePatch({ account }),
    onDateChange: (date: string): void => saveSchedule({ date }),
    onTimeChange: (time: string): void => saveSchedule({ time }),
    onAssigneeChange: (assignees: string): void => savePatch({ assignees }),
    onUrlSave: (url: string): void => savePatch({ url }),
    onPreviewPick: canUpload ? preview.pick : undefined,
    onPreviewRemove: canWork ? onPreviewRemove : undefined,
    onTextChange: (event: ChangeEvent<HTMLTextAreaElement>): void =>
      text.setDraft(event.target.value),
    onTextFocus: text.start,
    onTextBlur: (): void => {
      if (text.finish()) {
        savePatch({ text: text.draft });
      }
    },
    onDeleteConfirm: (): void => remove.mutate(),
  };
}
