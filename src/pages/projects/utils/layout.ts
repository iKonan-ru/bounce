import { PROJECT_COUNT_RULES, PROJECT_COUNT_WORDS } from '../constants/layout';

/** Число проектов словами: "4 проекта" */
export function getProjectCountLabel(count: number): string {
  return `${count} ${PROJECT_COUNT_WORDS[PROJECT_COUNT_RULES.select(count)] ?? ''}`;
}
