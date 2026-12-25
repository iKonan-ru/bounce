import { toast } from 'sonner';
import { ProjectDirection, useAccess } from '@/entities/project';
import type { Song, SongStatus } from '@/entities/song';
import {
  songQuery,
  getSongForDisplay,
  getSongStatus,
  MANUAL_SONG_STATUSES,
} from '@/entities/song';
import {
  sendRecordForm,
  Collections,
  queryKeys,
  getCollection,
  getErrorText,
  pb,
} from '@/shared/api';
import { SAVE_FAILED } from '@/shared/constants';
import {
  useMe,
  useFileUrl,
  useImageUpload,
  useIsWideScreen,
} from '@/shared/hooks';
import { warmImages } from '@/shared/utils';
import { useProjectCrumbs } from '@/widgets/page-crumbs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import {
  COVERS_APPEND_FIELD,
  COVER_THUMB_LARGE,
  COVER_THUMB_SMALL,
} from '../constants/song';
import type { UseSongPageResult } from '../types/song';

/** Песня, права и загрузка обложки из шапки */
export function useSongPage(): UseSongPageResult {
  const { projectId, songId } = useParams({
    from: '/app/p/$projectId/songs/$songId',
  });
  const isDesktop = useIsWideScreen();
  const song = useQuery(songQuery(songId));
  const crumbs = useProjectCrumbs(projectId, ProjectDirection.music);
  const access = useAccess(projectId);
  const me = useMe();
  const client = useQueryClient();
  const fileUrl = useFileUrl();
  // нажатие на пустую обложку в шапке - загрузка первой обложки
  const cover = useImageUpload(async (file, onProgress) => {
    const form = new FormData();
    form.append(COVERS_APPEND_FIELD, file);
    const next = await sendRecordForm<Song>(Collections.Songs, form, {
      id: songId,
      onProgress,
    });
    const added = next.covers.at(-1);
    await warmImages([
      fileUrl(next, added, COVER_THUMB_LARGE),
      fileUrl(next, added, COVER_THUMB_SMALL),
    ]);
    await client.invalidateQueries({ queryKey: queryKeys.songs.all });
  }, 'Обложка не загрузилась: проверьте соединение');

  const saveStatus = useMutation({
    mutationFn: (status: SongStatus): Promise<Song> =>
      getCollection(pb, Collections.Songs).update(songId, { status }),
    // не onSettled: без сети перечитывание не закончится, и несохранённый статус остался бы на экране
    onSuccess: (): Promise<void> =>
      client.invalidateQueries({ queryKey: queryKeys.songs.all }),
    onError: (error) => toast.error(getErrorText(error, SAVE_FAILED)),
  });
  const savedSong =
    song.data && getSongForDisplay(song.data, access.isReleaseEnabled);
  const canChangeStatus =
    access.canEdit &&
    savedSong !== undefined &&
    MANUAL_SONG_STATUSES.includes(getSongStatus(savedSong));
  // выбранный статус виден сразу, не дожидаясь сервера
  const shownSong =
    savedSong && saveStatus.isPending
      ? { ...savedSong, status: saveStatus.variables }
      : savedSong;

  return {
    isDesktop,
    projectId,
    songId,
    crumbs,
    isReleaseEnabled: access.isReleaseEnabled,
    canEdit: access.canEdit,
    canWork: access.canWork,
    meId: me?.id,
    isPending: song.isPending,
    isStatusSaving: saveStatus.isPending,
    onStatusChange: canChangeStatus ? saveStatus.mutate : undefined,
    song: shownSong,
    notesScope: { project: projectId, song: songId },
    onCoverPick: cover.pick,
    coverPending: cover.pending,
  };
}
