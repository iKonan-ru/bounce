import type { RefObject } from 'react';
import type { Project } from '@/entities/project';
import type { SongWithStages, SongStage, SongStatus } from '@/entities/song';
import type { FilterTab } from '@/shared/types';
import type { UseQueryResult } from '@tanstack/react-query';

/** Фильтр списка песен без отбора по статусу */
export enum FilterOption {
  /** Все песни */
  All = 'all',
}

/** Фильтр списка песен: все или один статус */
export type SongFilter = SongStatus | FilterOption;

/** Пропсы строки песни */
export interface SongRowProps {
  song: SongWithStages;
  projectId: string;
  /** Режим порядка: строку тянут, она не ссылка */
  isOrdering?: boolean;
  isReleaseEnabled: boolean;
}

/** Пропсы содержимого строки песни */
export interface SongRowContentProps {
  song: SongWithStages;
  isOrdering: boolean;
  isReleaseEnabled: boolean;
}

/** Пропсы прогресса песни */
export interface SongProgressProps {
  stages: SongStage[];
  /** Дата релиза; пусто - не назначена */
  releaseLabel: string;
}

/** Результат хука страницы проекта */
export interface UseProjectPageResult {
  isReleaseEnabled: boolean;
  projectId: string;
  project: Project | undefined;
  songs: UseQueryResult<SongWithStages[]>;
  canEdit: boolean;
  hasSongs: boolean;
  hasNoSongs: boolean;
  hasLoadError: boolean;
  filter: SongFilter;
  filterCounts: FilterTab<SongFilter>[];
  isCreating: boolean;
  setIsCreating: (isCreating: boolean) => void;
  isOrdering: boolean;
  /** Порядок можно менять: правит проект и песен в работе больше одной */
  canOrder: boolean;
  /** Отбор фильтром ничего не оставил */
  isFilteredEmpty: boolean;
  /** В работе - ручной порядок */
  mainSongs: SongWithStages[];
  /** Отправленные и выпущенные - от новых к старым */
  outSongs: SongWithStages[];
  listRef: RefObject<HTMLDivElement | null>;
  orderToggleRef: RefObject<HTMLButtonElement | null>;
  onNewSongClick: () => void;
  onOrderToggleClick: () => void;
  onSongsReorder: (from: string, to: string) => void;
  handleFilterSelect: (songFilter: SongFilter) => void;
}

/** Пропсы раздела ссылок проекта */
export interface LinksSectionProps {
  project: Project | undefined;
  isOrdering: boolean;
}
