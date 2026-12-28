import { VOICE_FORMATS, VOICE_NAME_PREFIX } from '../constants/voice-recorder';

/** Имя голосовой заметки */
export function checkIsVoiceName(name: string): boolean {
  return name.startsWith(VOICE_NAME_PREFIX);
}

/** Файл записан кнопкой "Голос", а не выбран на устройстве */
export function checkIsVoiceNote(file: File): boolean {
  return checkIsVoiceName(file.name);
}

/** Браузер умеет записывать с микрофона */
export function checkCanRecord(): boolean {
  return 'mediaDevices' in navigator && 'MediaRecorder' in window;
}

/** Первый формат, который умеет браузер */
export function getVoiceFormat(): (typeof VOICE_FORMATS)[number] | undefined {
  return VOICE_FORMATS.find((format) =>
    MediaRecorder.isTypeSupported(format.mime)
  );
}

/** Файл голосовой заметки: "Голосовая заметка 25.12.m4a" */
export function createVoiceFile(chunks: Blob[], extension: string): File {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');

  return new File(chunks, `${VOICE_NAME_PREFIX} ${day}.${month}.${extension}`, {
    type: chunks[0]?.type.split(';')[0] ?? '',
  });
}
