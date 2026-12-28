/** Сейчас идёт запись с микрофона */
let isRecordingNow = false;

/** Отметить начало или конец записи с микрофона */
export function setIsRecording(isRecording: boolean): void {
  isRecordingNow = isRecording;
}

/** Идёт запись с микрофона: приложение нельзя перезагружать само */
export function checkIsRecording(): boolean {
  return isRecordingNow;
}

/** Сейчас расшифровывается голосовая заметка */
let isTranscribingNow = false;

/** Отметить начало или конец расшифровки */
export function setIsTranscribing(isTranscribing: boolean): void {
  isTranscribingNow = isTranscribing;
}

/** Идёт расшифровка: приложение нельзя перезагружать само */
export function checkIsTranscribing(): boolean {
  return isTranscribingNow;
}
