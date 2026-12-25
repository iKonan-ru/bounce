import type { ReactNode } from 'react';
import type { StageStatus } from '@/entities/song';

/** Этап в строке списка: песни (songId), раздела Задачи (isTasks) или видео */
export interface StageTarget {
  projectId: string;
  songId?: string;
  isTasks?: boolean;
  stage: { id: string; title: string; status: StageStatus };
}

/** Общие действия этапов песни, видео и задачи */
export interface StageSwipeProps extends StageTarget {
  children: ReactNode;
}

/** Смена статуса этапа в строке */
export interface UseStageStatusResult {
  canWork: boolean;
  isBusy: boolean;
  onStatusChange: (status: StageStatus) => void;
}
