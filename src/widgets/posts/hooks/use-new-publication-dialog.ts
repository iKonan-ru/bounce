import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { toast } from 'sonner';
import { PostStatus } from '@/entities/post';
import { videosQuery } from '@/entities/video';
import { getPublicationFields } from '@/entities/video-post';
import type { PublicationFields } from '@/entities/video-post';
import {
  Collections,
  getCollection,
  getErrorText,
  pb,
  queryKeys,
} from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NewPublicationDialogProps } from '../types/publishing';

/** Новая публикация видео создаётся целиком; отказ не закрывает окно и не теряет введённое */
export function useNewPublicationDialog({
  projectId,
  videoId: cardVideoId,
  onClose,
}: NewPublicationDialogProps) {
  const client = useQueryClient();
  const me = useMe();
  const videos = useQuery(videosQuery(projectId));
  const [videoId, setVideoId] = useState(cardVideoId ?? '');
  const [status, setStatus] = useState<PostStatus>(PostStatus.idea);
  const [assignee, setAssignee] = useState('');
  const [fields, setFields] = useState(() => getPublicationFields());
  const change = (patch: Partial<PublicationFields>): void =>
    setFields((current) => ({ ...current, ...patch }));
  const add = useMutation({
    mutationFn: () =>
      getCollection(pb, Collections.VideoPosts).create({
        ...fields,
        title: fields.title.trim(),
        project: projectId,
        video: videoId,
        author: me?.id ?? '',
        status,
        assignees: assignee,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.videoPosts.all });
      onClose();
    },
    onError: (error) => {
      toast.error(
        getErrorText(error, 'Публикация не добавлена: проверьте соединение')
      );
    },
  });
  const isFilled =
    fields.title.trim() !== '' && fields.account !== '' && videoId !== '';
  const isSubmitDisabled = !isFilled || add.isPending;

  return {
    fields,
    status,
    assignee,
    videoId,
    videoOptions: [
      { value: '', label: 'Выбрать видео' },
      ...(videos.data ?? []).map((video) => ({
        value: video.id,
        label: video.title,
      })),
    ],
    isPending: add.isPending,
    isSubmitDisabled,
    setStatus,
    setAssignee,
    setVideoId,
    onTitleChange: (event: ChangeEvent<HTMLInputElement>): void =>
      change({ title: event.target.value }),
    onTextChange: (event: ChangeEvent<HTMLTextAreaElement>): void =>
      change({ text: event.target.value }),
    onAccountChange: (account: string): void => change({ account }),
    onDateChange: (date: string): void => change({ date }),
    onTimeChange: (time: string): void => change({ time }),
    onOpenChange: (isOpen: boolean): void => {
      if (!isOpen && !add.isPending) {
        onClose();
      }
    },
    onSubmit: (event: FormEvent): void => {
      event.preventDefault();

      if (!isSubmitDisabled) {
        add.mutate();
      }
    },
  };
}
