import {
  applyOptimisticEdit,
  Collections,
  getCollection,
  pb,
  queryKeys,
} from '@/shared/api';
import { QueryRoot } from '@/shared/types';
import type { QueryClient } from '@tanstack/react-query';
import type { VideoPost, VideoPostPatch } from '../types/publication';

/** Правка публикации видео: сразу в кэше, потом на сервере (shared/api/optimistic.ts) */
export async function updateVideoPost(
  client: QueryClient,
  post: Pick<VideoPost, 'id' | 'project'>,
  patch: VideoPostPatch
): Promise<void> {
  await applyOptimisticEdit(
    client,
    QueryRoot.VideoPosts,
    () =>
      client.setQueryData<VideoPost[]>(
        queryKeys.videoPosts.ofProject(post.project),
        (list) =>
          list?.map((cached) =>
            cached.id === post.id ? { ...cached, ...patch } : cached
          )
      ),
    () => getCollection(pb, Collections.VideoPosts).update(post.id, patch)
  );
}
