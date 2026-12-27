import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectDirection } from '@/entities/project';
import { getProjectLinks } from '@/entities/service';
import type { Video } from '@/entities/video';
import { NewVideoDialog } from '@/features/create-video';
import { ProjectLinksBar } from '@/features/project-links';
import { GROUP_ROWS } from '@/shared/constants';
import {
  PageActions,
  FilterTabs,
  OrderToggle,
  Button,
  Loading,
  SortableList,
  EmptyState,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { TABLE_COLUMNS, ORDER_PRESS_DELAY_MS } from '../constants/videos';
import { useVideosPage } from '../hooks/use-videos-page';
import { VideoRow } from './video-row';

/** Видео проекта */
export function VideosPage(): ReactNode {
  const {
    project,
    projectId,
    videos,
    visibleVideos,
    filter,
    filterCounts,
    onFilterSelect,
    isOrdering,
    canOrder,
    listRef,
    orderToggleRef,
    onOrderToggle,
    canEdit,
    isPending,
    isError,
    isEnabled,
    isCreating,
    onCreate,
    onClose,
    onReorder,
  } = useVideosPage();
  const renderRow = (video: Video): ReactNode => (
    <VideoRow video={video} isOrdering={isOrdering} projectId={projectId} />
  );

  if (isPending) {
    return <Loading className="h-40 rounded-xl" />;
  }

  if (!isEnabled) {
    return <p className="text-dim">Направление видео не включено.</p>;
  }

  const hasLinks =
    project && getProjectLinks(project, ProjectDirection.video).length > 0;

  return (
    <>
      <PageActions>
        {canEdit && (
          <Button
            className="max-sm:px-2.5"
            onClick={onCreate}
            disabled={isPending || isError}
          >
            <Plus data-icon="inline-start" />
            Новое видео
          </Button>
        )}
      </PageActions>
      {isError && <p className="text-led-red">Видео не загрузились.</p>}
      {videos.length > 0 && (
        <>
          <FilterTabs
            options={filterCounts}
            value={filter}
            onChange={onFilterSelect}
            isDisabled={isOrdering}
          >
            {canOrder && (
              <OrderToggle
                isOrdering={isOrdering}
                toggleRef={orderToggleRef}
                onClick={onOrderToggle}
              />
            )}
          </FilterTabs>
          {visibleVideos.length === 0 && (
            <EmptyState>Таких видео нет</EmptyState>
          )}
          <div
            aria-hidden="true"
            className={cn('hidden px-4 py-2 text-xs text-dim', TABLE_COLUMNS)}
          >
            <span>Видео</span>
            <span>Статус</span>
            <span>Прогресс</span>
          </div>
          <div ref={listRef}>
            {isOrdering ? (
              <SortableList
                items={visibleVideos}
                onReorder={onReorder}
                isWhole
                pressDelay={ORDER_PRESS_DELAY_MS}
                className={cn(
                  GROUP_ROWS,
                  'ring-2 ring-ring/40 dark:ring-ring/50'
                )}
              >
                {renderRow}
              </SortableList>
            ) : (
              <ul className={GROUP_ROWS}>
                {visibleVideos.map((video) => (
                  <li key={video.id}>{renderRow(video)}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {!isError && videos.length === 0 && (
        <EmptyState
          action={
            canEdit && (
              <Button variant="secondary" onClick={onCreate}>
                <Plus data-icon="inline-start" />
                Новое видео
              </Button>
            )
          }
        >
          Видео пока нет
        </EmptyState>
      )}
      {isCreating && canEdit && (
        <NewVideoDialog projectId={projectId} onClose={onClose} />
      )}
      {project && hasLinks && (
        <ProjectLinksBar
          project={project}
          direction={ProjectDirection.video}
          className="mt-auto pt-10"
        />
      )}
    </>
  );
}
