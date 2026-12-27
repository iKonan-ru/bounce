import type { ReactNode } from 'react';
import type { Video } from '@/entities/video';
import type { PublicationFields, VideoPost } from '@/entities/video-post';

export interface VideoPublicationsProps {
  projectId: string;
  video?: Video | undefined;
  assigneeId?: string | undefined;
}

export interface PublicationDialogProps {
  projectId: string;
  post: VideoPost;
  canWork: boolean;
  onClose: () => void;
}

export interface NewPublicationDialogProps {
  projectId: string;
  videoId?: string | undefined;
  onClose: () => void;
}

export type PublicationSchedule = Pick<
  PublicationFields,
  'date' | 'time' | 'timezone'
>;

export interface PublicationFieldsProps {
  projectId: string;
  account: string;
  schedule: PublicationSchedule;
  assignee: string;
  disabled: boolean;
  onAccountChange: (account: string) => void;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  onAssigneeChange: (assignee: string) => void;
  /** Строки, которых нет у новой публикации */
  children?: ReactNode;
}

export interface VideoPostRowProps {
  post: VideoPost;
  accountName: string;
  /** Сервис аккаунта: его значок */
  serviceId: string;
  videoTitle?: string | undefined;
  onOpen: (id: string) => void;
}
