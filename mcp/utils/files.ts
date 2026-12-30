import type { Note } from '@/entities/note';
import type { Project } from '@/entities/project';
import type { Song } from '@/entities/song';
import type { Video } from '@/entities/video';
import type { VideoPost } from '@/entities/video-post';
import { Collections } from '@/shared/api';
import { getDisplayFileName } from '@/shared/utils';
import type { FileEntry } from '../types/files';

/** Файл записи; поле пустое - файла нет */
function getEntry(
  collection: string,
  recordId: string,
  stored: string | undefined,
  kind: string,
  name?: string
): FileEntry[] {
  return stored
    ? [
        {
          file_id: `${collection}/${recordId}/${stored}`,
          name: name || getDisplayFileName(stored),
          kind,
        },
      ]
    : [];
}

/** Картинка проекта */
export function getProjectFiles({ id, avatar }: Project): FileEntry[] {
  return getEntry(Collections.Projects, id, avatar, 'картинка проекта');
}

/** Обложки песни; файлы релиза - если выпуск песен в проекте включён */
export function getSongFiles(song: Song, hasRelease: boolean): FileEntry[] {
  const { id, covers = [], main_cover: mainCover } = song;

  return [
    ...covers.flatMap((cover) =>
      getEntry(
        Collections.Songs,
        id,
        cover,
        cover === mainCover ? 'основная обложка' : 'обложка'
      )
    ),
    ...(hasRelease
      ? [
          ...getEntry(
            Collections.Songs,
            id,
            song.release_cover,
            'обложка релиза'
          ),
          ...getEntry(
            Collections.Songs,
            id,
            song.release_audio,
            'финальный трек'
          ),
        ]
      : []),
  ];
}

/** Превью видео */
export function getVideoFiles({ id, preview }: Video): FileEntry[] {
  return getEntry(Collections.Videos, id, preview, 'превью');
}

/** Превью публикации видео */
export function getVideoPostFiles({ id, preview }: VideoPost): FileEntry[] {
  return getEntry(Collections.VideoPosts, id, preview, 'превью');
}

/** Картинки, аудио и документы заметки */
export function getNoteFiles(note: Note): FileEntry[] {
  const { id } = note;

  return [
    ...note.images.flatMap((file) =>
      getEntry(Collections.Notes, id, file, 'картинка')
    ),
    ...note.audio.flatMap((file, index) =>
      getEntry(Collections.Notes, id, file, 'аудио', note.audio_names?.[index])
    ),
    ...note.files.flatMap((file, index) =>
      getEntry(
        Collections.Notes,
        id,
        file,
        'документ',
        note.file_info?.[index]?.name
      )
    ),
  ];
}
