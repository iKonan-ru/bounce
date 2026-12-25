/** Запись с микрофона: состояние и действия */
export interface UseVoiceRecorderResult {
  isRecording: boolean;
  /** Микрофон включается: ждём разрешения человека */
  isStarting: boolean;
  /** Сколько секунд уже записано */
  seconds: number;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
}

/** Пропсы строки идущей записи */
export interface VoiceRecorderBarProps {
  seconds: number;
  onStop: () => void;
  onCancel: () => void;
}

/** Пропсы значка аудиофайла */
export interface AudioFileIconProps {
  file: File;
}
