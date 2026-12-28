import {
  FolderOpen,
  Disc3,
  Film,
  ListChecks,
  CalendarCheck,
  CalendarDays,
  MessagesSquare,
} from 'lucide-react';
import {
  projectsQuery,
  getLastProject,
  getProjectRole,
  ProjectDirection,
} from '@/entities/project';
import { useMe } from '@/shared/hooks';
import { useQuery } from '@tanstack/react-query';
import type {
  MobileTab,
  TabBarProps,
  UseTabBarResult,
} from '../types/app-shell';
import { AppPath, ProjectSection } from '../types/app-shell';

/**
 * Разделы выбранного проекта; сохраненный проект доступен только участнику
 *
 * Без проекта - только "Проекты": остальных разделов вне проекта нет. Когда в проекте включено всё,
 * семь пунктов в ряд не помещаются: дела, календарь и заметки уходят под "Ещё"
 */
export function useTabBar({
  projectId,
  pathname,
  section,
}: TabBarProps): UseTabBarResult {
  const me = useMe();
  const projects = useQuery(projectsQuery);
  const rememberedId = projectId ?? getLastProject();
  const project = projects.data?.find(
    (candidate) =>
      candidate.id === rememberedId && getProjectRole(candidate, me?.id)
  );

  const items: MobileTab[] = [
    {
      label: project?.name ?? 'Проекты',
      project,
      icon: FolderOpen,
      link: { to: '/projects' },
      isCurrent: pathname === AppPath.Projects,
    },
  ];

  if (!project) {
    return { tabs: items, more: [] };
  }

  if (project.directions.includes(ProjectDirection.music)) {
    items.push({
      label: 'Музыка',
      icon: Disc3,
      link: { to: '/p/$projectId/songs', params: { projectId: project.id } },
      isCurrent: !!projectId && section === ProjectSection.Songs,
    });
  }

  if (project.directions.includes(ProjectDirection.video)) {
    items.push({
      label: 'Видео',
      icon: Film,
      link: { to: '/p/$projectId/videos', params: { projectId: project.id } },
      isCurrent: !!projectId && section === ProjectSection.Videos,
    });
  }

  if (project.directions.includes(ProjectDirection.other)) {
    items.push({
      label: 'Задачи',
      icon: ListChecks,
      link: { to: '/p/$projectId/tasks', params: { projectId: project.id } },
      isCurrent: !!projectId && section === ProjectSection.Tasks,
    });
  }

  const calendar: MobileTab[] = project.calendar_enabled
    ? [
        {
          label: 'Календарь',
          icon: CalendarDays,
          link: {
            to: '/p/$projectId/calendar',
            params: { projectId: project.id },
          },
          isCurrent: !!projectId && section === ProjectSection.Calendar,
        },
      ]
    : [];
  const common: MobileTab[] = [
    {
      label: 'Дела',
      icon: CalendarCheck,
      link: { to: '/p/$projectId/plan', params: { projectId: project.id } },
      isCurrent: !!projectId && section === ProjectSection.Plan,
    },
    ...calendar,
    {
      label: 'Заметки',
      icon: MessagesSquare,
      link: { to: '/p/$projectId/notes', params: { projectId: project.id } },
      isCurrent: !!projectId && section === ProjectSection.Notes,
    },
  ];
  const isEverythingOn =
    calendar.length > 0 &&
    Object.values(ProjectDirection).every((direction) =>
      project.directions.includes(direction)
    );

  return isEverythingOn
    ? { tabs: items, more: common }
    : { tabs: [...items, ...common], more: [] };
}
