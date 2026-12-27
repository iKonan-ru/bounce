import type {
  ArrangedProjects,
  LayoutEdit,
  LayoutItem,
  ProjectLayout,
} from '../types/layout';
import type { Project } from '../types/project';

/** Проекты по списку id; недоступные пропускаются */
function pickProjects(
  ids: readonly string[],
  projectById: ReadonlyMap<string, Project>
): Project[] {
  return ids.flatMap((id) => projectById.get(id) ?? []);
}

/** Разложить проекты; которых в раскладке ещё нет - в конец общего списка, как пришли */
export function arrangeProjects(
  projects: readonly Project[],
  layout: ProjectLayout
): ArrangedProjects {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const pinnedIds = new Set(layout.pinned);
  const checkIsPinned = ({ id }: Project): boolean => pinnedIds.has(id);
  const checkIsLoose = ({ id }: Project): boolean => !pinnedIds.has(id);
  const itemById = new Map<string, LayoutItem>();
  const groupedIds = new Set<string>();

  for (const { id, name, projects: ids } of layout.groups) {
    const grouped = pickProjects(ids, projectById);
    for (const project of grouped) {
      groupedIds.add(project.id);
    }
    itemById.set(id, {
      id,
      group: {
        id,
        name,
        pinned: grouped.filter(checkIsPinned),
        projects: grouped.filter(checkIsLoose),
      },
    });
  }

  const ungrouped = projects.filter(({ id }) => !groupedIds.has(id));
  for (const project of ungrouped.filter(checkIsLoose)) {
    itemById.set(project.id, { id: project.id, project });
  }

  const orderedIds = new Set([...layout.order, ...itemById.keys()]);
  const ungroupedById = new Map(
    ungrouped.map((project) => [project.id, project])
  );
  const ungroupedIds = new Set([...layout.order, ...ungroupedById.keys()]);

  return {
    pinned: pickProjects([...ungroupedIds], ungroupedById).filter(
      checkIsPinned
    ),
    items: [...orderedIds].flatMap((id) => itemById.get(id) ?? []),
  };
}

/** Закрепить проект или открепить */
export function togglePin(projectId: string): LayoutEdit {
  return (layout) => ({
    ...layout,
    pinned: layout.pinned.includes(projectId)
      ? layout.pinned.filter((id) => id !== projectId)
      : [...layout.pinned, projectId],
  });
}

/** Перенести проект в конец группы; без группы - в конец общего списка */
export function moveToGroup(
  projectId: string,
  groupId: string | null
): LayoutEdit {
  return (layout) => ({
    ...layout,
    order: layout.order.filter((id) => id !== projectId),
    groups: layout.groups.map((group) => {
      const rest = group.projects.filter((id) => id !== projectId);

      return {
        ...group,
        projects: group.id === groupId ? [...rest, projectId] : rest,
      };
    }),
  });
}

/** Новая группа - первой в общем списке */
export function addGroup(id: string, name: string): LayoutEdit {
  return (layout) => ({
    ...layout,
    order: [id, ...layout.order],
    groups: [...layout.groups, { id, name, projects: [] }],
  });
}

/** Переименовать группу */
export function renameGroup(groupId: string, name: string): LayoutEdit {
  return (layout) => ({
    ...layout,
    groups: layout.groups.map((group) =>
      group.id === groupId ? { ...group, name } : group
    ),
  });
}

/** Удалить группу: её проекты остаются на её месте в общем списке */
export function removeGroup(groupId: string): LayoutEdit {
  return (layout) => {
    const removed = layout.groups.find((group) => group.id === groupId);

    return {
      ...layout,
      order: layout.order.flatMap((id) =>
        id === groupId ? (removed?.projects ?? []) : [id]
      ),
      groups: layout.groups.filter((group) => group.id !== groupId),
    };
  };
}

/**
 * Новый порядок общего списка или группы
 *
 * Id, которых на экране не было (доступ к проекту закрыт), остаются в конце: доступ могут вернуть
 */
export function setOrder(
  groupId: string | null,
  ids: readonly string[]
): LayoutEdit {
  const getOrder = (previous: readonly string[]): string[] => [
    ...new Set([...ids, ...previous]),
  ];

  return (layout) => {
    if (groupId === null) {
      return { ...layout, order: getOrder(layout.order) };
    }

    return {
      ...layout,
      groups: layout.groups.map((group) =>
        group.id === groupId
          ? { ...group, projects: getOrder(group.projects) }
          : group
      ),
    };
  };
}
