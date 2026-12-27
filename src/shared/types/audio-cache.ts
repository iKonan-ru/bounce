/** Загрузка, которая идёт сейчас */
export interface AudioDownload {
  key: string;
  abort: AbortController;
}

/** Ход загрузки: доля скачанного (0..1) */
export type ProgressHandler = (fraction: number) => void;

/** Как сохранять запись на устройство */
export interface KeepAudioOptions {
  onProgress: ProgressHandler;
  /** У плеера есть запас звука: можно занять канал загрузкой */
  checkCanDownload: () => boolean;
}
