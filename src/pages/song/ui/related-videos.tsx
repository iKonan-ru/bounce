import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { videosQuery } from '@/entities/video';
import { GROUP_ROWS } from '@/shared/constants';
import { Section } from '@/shared/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { RelatedVideosProps } from '../types/song';

/** Одна песня может сопровождаться несколькими роликами */
export function RelatedVideos({
  projectId,
  songId,
}: RelatedVideosProps): ReactNode {
  const query = useQuery(videosQuery(projectId));
  const videos = (query.data ?? []).filter((video) => video.song === songId);

  if (videos.length === 0) {
    return null;
  }

  return (
    <Section title="Видео">
      <div className={GROUP_ROWS}>
        {videos.map((video) => {
          const params = { projectId, videoId: video.id };

          return (
            <Link
              key={video.id}
              to="/p/$projectId/videos/$videoId"
              params={params}
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-groove/30"
            >
              <span className="min-w-0 flex-1">{video.title}</span>
              <ChevronRight className="size-4 shrink-0 text-dim/60" />
            </Link>
          );
        })}
      </div>
    </Section>
  );
}
