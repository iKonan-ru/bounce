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
