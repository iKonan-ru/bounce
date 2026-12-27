import type { ReactNode } from 'react';
import { POST_STATUS_LABEL, PostStatus } from '@/entities/post';
import {
  AvatarStack,
  getPeopleById,
  useProjectPeople,
} from '@/entities/project';
import {
  getServiceById,
  MUSIC_SERVICES,
  ServiceIcon,
} from '@/entities/service';
import { MentionText } from '@/entities/user';
import {
  getPublicationDay,
  getPublicationTimeLabel,
} from '@/entities/video-post';
import { Due } from '@/shared/ui';
import { cn, getBucket, getDateLabel } from '@/shared/utils';
import { META_SEPARATOR } from '../constants/post-row';
import type { VideoPostRowProps } from '../types/publishing';
import { PostStatusDot } from './post-status-dot';
import { PostSwipe } from './post-swipe';

/** Та же строка, что у публикации песни; аккаунт различает публикации даже на одной площадке */
export function VideoPostRow({
  post,
  accountName,
  serviceId,
  videoTitle,
  onOpen,
}: VideoPostRowProps): ReactNode {
  const people = getPeopleById(useProjectPeople(post.project));
  const assignee = people.get(post.assignees);
  const service = getServiceById(MUSIC_SERVICES, serviceId);
  const day = getPublicationDay(post);
  const isPublished = post.status === PostStatus.published;
  const metaLabel = [accountName, POST_STATUS_LABEL[post.status], videoTitle]
    .filter(Boolean)
    .join(META_SEPARATOR);
  const timeLabel = getPublicationTimeLabel(post);
  const titleClassName = cn('text-pretty', { 'text-dim': isPublished });
  const onClick = (): void => onOpen(post.id);

  return (
    <PostSwipe post={post} isVideo>
      <button
        data-swipe-row
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-groove/30"
      >
        <span className="flex size-6 shrink-0 items-center justify-center">
          <PostStatusDot post={post} />
        </span>
        <span className="flex min-h-9 min-w-0 flex-1 flex-col justify-center">
          <span className={titleClassName}>
            <MentionText text={post.title} />
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-dim">
            {service && <ServiceIcon service={service} className="size-3.5" />}
            <span className="truncate">{metaLabel}</span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          {!isPublished && (
            <Due due={day} bucket={getBucket(day, new Date())} />
          )}
          {isPublished && day && (
            <span className="text-xs text-dim tabular-nums">
              {getDateLabel(day)}
            </span>
          )}
          {timeLabel && (
            <span className="text-xs text-dim tabular-nums">{timeLabel}</span>
          )}
        </span>
        {assignee && <AvatarStack users={[assignee]} />}
      </button>
    </PostSwipe>
  );
}
