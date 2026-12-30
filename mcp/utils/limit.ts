import { REQUESTS_PER_MINUTE } from '../constants/mcp';

/** Запросы каждого подключения за текущую минуту */
const counts = new Map<string, number>();

/** Подключение ещё не исчерпало запросы этой минуты */
export function checkIsWithinLimit(connection: string): boolean {
  const count = (counts.get(connection) ?? 0) + 1;
  counts.set(connection, count);

  return count <= REQUESTS_PER_MINUTE;
}

/** Новая минута */
export function resetLimits(): void {
  counts.clear();
}
