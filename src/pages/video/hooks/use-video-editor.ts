import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { normalizeUrl } from '@/entities/service';
import { songsQuery } from '@/entities/song';
import type { VideoMaterial, VideoPatch } from '@/entities/video';
import { useDraft } from '@/shared/hooks';
import { useQuery } from '@tanstack/react-query';
import type { VideoEditorProps } from '../types/video';

/** В строке материала что-то набрано */
function checkIsFilled(item: VideoMaterial): boolean {
  return item.name.trim() !== '' || item.url.trim() !== '';
}

/** Сайт ссылки: название материала, если своё не придумали */
function getUrlHost(url: string): string {
  const normalized = normalizeUrl(url);

  return normalized ? new URL(normalized).hostname.replace(/^www\./, '') : '';
}

/** Материал для сохранения; без названия или с неверным адресом - null */
function getReadyMaterial(item: VideoMaterial): VideoMaterial | null {
  const name = item.name.trim();
  const url = normalizeUrl(item.url);

  return name && url ? { name, url } : null;
}

/** Все поля сохраняются сами; список материалов уходит целиком, когда из строки вышли */
export function useVideoEditor({
  video,
  onSave,
}: Pick<VideoEditorProps, 'video' | 'onSave'>) {
  const description = useDraft(video.description);
  const script = useDraft(video.script);
  const aspect = video.aspect || '';
  const song = video.song;
  const [materialDraft, setMaterialDraft] = useState<VideoMaterial[] | null>(
    null
  );
  /** Строка, которую сейчас заполняют: её не помечаем ошибкой раньше времени */
  const [editedMaterial, setEditedMaterial] = useState<number | null>(null);
  const [removedMaterial, setRemovedMaterial] = useState<number | null>(null);
  const materials = materialDraft ?? video.materials ?? [];
  const songs = useQuery(songsQuery(video.project));
  const songOptions = [
    { value: '', label: 'Без песни' },
    ...(songs.data ?? []).map((item) => ({
      value: item.id,
      label: item.title,
    })),
  ];
  const saveField = (patch: VideoPatch): void => {
    void onSave(patch).catch(() => undefined);
  };
  const onDescriptionChange = (event: ChangeEvent<HTMLTextAreaElement>): void =>
    description.setDraft(event.target.value);
  const onScriptChange = (event: ChangeEvent<HTMLTextAreaElement>): void =>
    script.setDraft(event.target.value);
  const onAspectChange = (value: string): void =>
    saveField({ aspect: (value as VideoPatch['aspect']) || '' });
  const onSongChange = (value: string): void => saveField({ song: value });
  const onDescriptionBlur = (): void => {
    if (description.finish()) {
      saveField({ description: description.draft });
    }
  };
  const onScriptBlur = (): void => {
    if (script.finish()) {
      saveField({ script: script.draft });
    }
  };
  // пустые строки не в счёт; пока хоть одна заполнена не до конца, список ждёт её
  const saveMaterials = (next: VideoMaterial[]): void => {
    setMaterialDraft(next);
    const ready = next.filter(checkIsFilled).map(getReadyMaterial);
    const isReady = ready.every((item) => item !== null);
    const isChanged =
      JSON.stringify(ready) !== JSON.stringify(video.materials ?? []);

    if (!isReady || !isChanged) {
      return;
    }

    void onSave({ materials: ready })
      .then(() =>
        setMaterialDraft((current) => (current === next ? null : current))
      )
      .catch(() => undefined);
  };
  const onMaterialChange = (
    index: number,
    field: 'name' | 'url',
    value: string
  ): void =>
    setMaterialDraft((current) =>
      (current ?? materials).map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  const onMaterialLeave = (): void => {
    setEditedMaterial(null);
    saveMaterials(
      materials.map((item) => ({
        ...item,
        name: item.name.trim() || getUrlHost(item.url),
      }))
    );
  };
  const removeMaterial = (index: number): void =>
    saveMaterials(materials.filter((_, i) => i !== index));
  // у пустой строки терять нечего; ссылку убираем после вопроса
  const onMaterialRemove = (index: number): void => {
    const item = materials[index];

    if (item && checkIsFilled(item)) {
      setRemovedMaterial(index);

      return;
    }

    removeMaterial(index);
  };
  const onMaterialRemoveConfirm = (): void => {
    if (removedMaterial !== null) {
      removeMaterial(removedMaterial);
    }

    setRemovedMaterial(null);
  };
  const onMaterialRemoveCancel = (): void => setRemovedMaterial(null);
  const onMaterialAdd = (): void =>
    setMaterialDraft((current) => [
      ...(current ?? materials),
      { name: '', url: '' },
    ]);

  return {
    description: description.draft,
    script: script.draft,
    aspect,
    song,
    materials: materials.map((item, index) => ({
      ...item,
      isInvalid:
        index !== editedMaterial &&
        checkIsFilled(item) &&
        normalizeUrl(item.url) === null,
    })),
    removedMaterialName:
      removedMaterial === null ? undefined : materials[removedMaterial]?.name,
    songOptions,
    onDescriptionChange,
    onDescriptionFocus: description.start,
    onDescriptionBlur,
    onScriptBlur,
    onScriptFocus: script.start,
    onScriptChange,
    onAspectChange,
    onSongChange,
    onMaterialChange,
    onMaterialRemove,
    onMaterialRemoveConfirm,
    onMaterialRemoveCancel,
    onMaterialFocus: setEditedMaterial,
    onMaterialLeave,
    onMaterialAdd,
  };
}
