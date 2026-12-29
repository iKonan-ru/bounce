import type { PlanEntry } from '@/widgets/plan';

/** Сделанное: сначала последнее */
export function sortDoneEntries(entries: readonly PlanEntry[]): PlanEntry[] {
  return entries
    .filter((entry) => entry.isDone)
    .toSorted((first, second) => second.doneAt.localeCompare(first.doneAt));
}
