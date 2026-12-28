import type { UseTranscriptionResult } from '../types/transcription';
import { TranscriptionPhase } from '../types/transcription';

/** Что происходит, словами */
export function getPhaseLabel(phase: TranscriptionPhase): string {
  return phase === TranscriptionPhase.Downloading
    ? 'Скачиваю модель'
    : 'Расшифровываю';
}

/** Ход расшифровки под названием записи: "Расшифровываю, 40%"; не идёт - ничего */
export function getTranscriptionStatus({
  active,
  percent,
}: UseTranscriptionResult): string | undefined {
  return active ? `${getPhaseLabel(active.phase)}, ${percent}%` : undefined;
}
