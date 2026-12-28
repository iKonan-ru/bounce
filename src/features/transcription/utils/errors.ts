/** Ошибка с текстом для человека */
export class TranscriptionError extends Error {}

/** Выполнить шаг; не вышло - ошибка с понятной причиной */
export async function explain<T>(
  task: Promise<T>,
  message: string
): Promise<T> {
  try {
    return await task;
  } catch (error) {
    throw new TranscriptionError(message, { cause: error });
  }
}
