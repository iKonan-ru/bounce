import type { ReactNode, RefObject } from 'react';
import type { AudioMeta, TrackFile } from './player';

/** Результат хука близости к экрану */
export interface UseNearScreenResult {
  /** Запись на экране или вот-вот покажется; однажды став true, больше не меняется */
  isNearScreen: boolean;
}

/** Известная длительность записи */
export interface KnownDuration {
  key: string;
  duration: number;
}

/** Результат хука длительности записи */
export interface UseDurationResult {
  /** Длительность в секундах; 0 - ещё неизвестна */
  duration: number;
}

/** Пропсы записи */
export interface AudioPlayerProps {
  /** Файл на сервере или выбранный, но ещё не отправленный */
  source: TrackFile | File;
  name: string;
  /** Готовые сведения для системы (финальная версия: песня и её обложка) */
  meta?: AudioMeta;
  /** Взять сведения из тегов MP3; у WAV и файлов без тегов - только имя файла */
  shouldReadTags?: boolean;
  /** Что это за запись, мелко над названием ("Финальная версия") */
  caption?: string;
  /** Кнопка "заменить" рядом со скачиванием */
  onReplace?: (() => void) | undefined;
  /** Кнопка "убрать" рядом со скачиванием */
  onRemove?: (() => void) | undefined;
  /** Своя кнопка перед скачиванием */
  action?: ReactNode;
  /** Что сейчас происходит с записью - вместо длительности и формата */
  status?: string | undefined;
  /** Содержимое под записью, в той же карточке */
  children?: ReactNode;
}

/** Параметры хука записи */
export interface UseAudioPlayerParams extends Pick<
  AudioPlayerProps,
  'source' | 'name'
> {
  meta: AudioMeta | undefined;
  shouldReadTags: boolean | undefined;
  caption: string | undefined;
}

/** Результат хука записи */
export interface UseAudioPlayerResult {
  rootRef: RefObject<HTMLDivElement | null>;
  downloadUrl: string | undefined;
  /** Название без расширения */
  title: string;
  /** Длительность и формат или сообщение, что файл не открывается */
  info: string;
  /** Эта запись сейчас в плеере */
  isCurrent: boolean;
  hasCaption: boolean;
  /** Длительность и формат справа: с подписью сверху, на широком экране */
  showSideInfo: boolean;
  isPlaying: boolean;
  isPlayDisabled: boolean;
  playLabel: string;
  downloadLabel: string;
  replaceLabel: string;
  removeLabel: string;
  onPlayClick: () => void;
}
