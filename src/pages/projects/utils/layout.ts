import type { ArrangedProjects } from '@/entities/project';
import type { LayoutChunk } from '../types/layout';

/** Проекты частями: подряд между группами - одной сеткой, закреплённые - в начале первой */
export function getLayoutChunks({
  pinned,
  items,
}: ArrangedProjects): LayoutChunk[] {
  const chunks: LayoutChunk[] =
    pinned.length > 0 ? [{ id: 'pinned', pinned, projects: [] }] : [];
  for (const item of items) {
    const last = chunks.at(-1);

    if (item.group) {
      chunks.push({ id: item.id, group: item.group });
    } else if (last?.projects) {
      last.projects.push(item.project);
    } else {
      chunks.push({ id: item.id, projects: [item.project] });
    }
  }

  return chunks;
}
