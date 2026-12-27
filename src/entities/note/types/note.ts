import type { ProjectTask, TaskStage } from '@/entities/project-task';
import type { Song, SongStage } from '@/entities/song';
import type { User } from '@/entities/user';
import type { Video, VideoStage } from '@/entities/video';
import type { NotesResponse } from '@/shared/api';

/** Документ заметки, как он назывался у человека */
export interface DocumentInfo {
  name: string;
  size: number;
}

export type Note = NotesResponse<
  string[],
  DocumentInfo[],
  {
    author?: User;
    song?: Song;
    stage?: SongStage;
    video?: Video;
    video_stage?: VideoStage;
    other_stage?: TaskStage;
    project_task?: ProjectTask;
  }
>;
