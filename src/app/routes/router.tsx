import { getLastProject } from '@/entities/project';
import type { AbstractObject } from '@/shared/types';
import { NotFoundScreen, ErrorScreen } from '@/shared/ui';
import { AuthGate } from '@/widgets/app-shell';
import {
  createRootRoute,
  Outlet,
  createRoute,
  redirect,
  createRouter,
  lazyRouteComponent,
} from '@tanstack/react-router';
import { ProjectEntry } from '../ui/project-entry';
import { ProjectGuard } from '../ui/project-guard';

/** Значение параметра create в адресе, которое открывает создание проекта */
const CREATE_PARAM_TRUE = 'true';

/** День в адресе календаря */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Параметры адреса списка проектов */
interface ProjectsSearch {
  /** Сразу открыть создание проекта */
  create?: boolean;
}

/** Параметры адреса списка проектов из строки адреса */
function parseProjectsSearch(raw: AbstractObject): ProjectsSearch {
  const isCreate = raw.create === true || raw.create === CREATE_PARAM_TRUE;

  if (isCreate) {
    return { create: true };
  }

  return {};
}

/** Параметры адреса календаря: "Назад" возвращает на то же место; без них - список и всё */
interface CalendarSearch {
  view?: 'month' | undefined;
  /** Выбранный день */
  day?: string | undefined;
  /** Открытый месяц, если в нём нет выбранного дня: любой его день */
  month?: string | undefined;
  events?: false | undefined;
  deadlines?: false | undefined;
  mine?: true | undefined;
  /** Открытое событие: сюда ведёт уведомление */
  event?: string | undefined;
}

/** День вида "гггг-мм-дд" */
function checkIsDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    DAY_RE.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

/** Параметры адреса календаря из строки адреса; непонятные пропускаются */
function parseCalendarSearch(raw: AbstractObject): CalendarSearch {
  const { view, day, month, events, deadlines, mine, event } = raw;

  return {
    ...(view === 'month' && { view }),
    ...(checkIsDay(day) && { day }),
    ...(checkIsDay(month) && { month }),
    ...(events === false && { events }),
    ...(deadlines === false && { deadlines }),
    ...(mine === true && { mine }),
    ...(typeof event === 'string' && { event }),
  };
}

/** Корневой маршрут */
const rootRoute = createRootRoute({ component: Outlet });

/** Вход */
const loginRoute = createRoute({
  getParentRoute: (): typeof rootRoute => rootRoute,
  path: '/login',
  component: lazyRouteComponent(() => import('@/pages/login'), 'LoginPage'),
});

/** Подключение 2FA */
const setupRoute = createRoute({
  getParentRoute: (): typeof rootRoute => rootRoute,
  path: '/setup-2fa',
  component: lazyRouteComponent(
    () => import('@/pages/setup-2fa'),
    'SetupTotpPage'
  ),
});

/** Одноразовая ссылка: приглашение в проект или новый пароль */
const accessLinkRoute = createRoute({
  getParentRoute: (): typeof rootRoute => rootRoute,
  path: '/link',
  component: lazyRouteComponent(
    () => import('@/pages/access-link'),
    'AccessLinkPage'
  ),
});

/** Приложение ИИ просит доступ к проектам (pb_hooks/ai.pb.js) */
const connectRoute = createRoute({
  getParentRoute: (): typeof rootRoute => rootRoute,
  path: '/connect',
  component: lazyRouteComponent(() => import('@/pages/connect'), 'ConnectPage'),
});

/** Всё остальное - после входа и подключения обязательной 2FA (AuthGate) */
const appRoute = createRoute({
  getParentRoute: (): typeof rootRoute => rootRoute,
  id: 'app',
  component: AuthGate,
});

/** Старт: последний открытый проект, иначе список проектов */
const indexRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/',
  beforeLoad: (): never => {
    const lastProjectId = getLastProject();

    if (lastProjectId) {
      throw redirect({
        to: '/p/$projectId',
        params: { projectId: lastProjectId },
      });
    }

    throw redirect({ to: '/projects' });
  },
});

/** Список проектов */
const projectsRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/projects',
  validateSearch: parseProjectsSearch,
  component: lazyRouteComponent(
    () => import('@/pages/projects'),
    'ProjectsPage'
  ),
});

/** Параметр старой ссылки выбирает проект в едином плане */
function parsePlanSearch(raw: AbstractObject): { planProject?: string } {
  return typeof raw.planProject === 'string'
    ? { planProject: raw.planProject }
    : {};
}

/** Старые ссылки ведут в проект или к выбору проекта */
const unifiedPlanRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/plan',
  validateSearch: parsePlanSearch,
  beforeLoad: ({ search }): never => {
    if (search.planProject) {
      throw redirect({
        to: '/p/$projectId/plan',
        params: { projectId: search.planProject },
      });
    }

    throw redirect({ to: '/projects' });
  },
});

/** Совместимость удаленного обзора задач */
const planOverviewRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/plan/overview',
  beforeLoad: (): never => {
    throw redirect({ to: '/projects' });
  },
});

/** Совместимость удаленного личного блокнота */
const unifiedNotesRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/notes',
  beforeLoad: (): never => {
    throw redirect({ to: '/projects' });
  },
});

/** Совместимость старого адреса личного плана */
const myPlanRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/my-plan',
  beforeLoad: (): never => {
    throw redirect({ to: '/plan' });
  },
});

/** Профиль */
const meRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/me',
  component: lazyRouteComponent(() => import('@/pages/me'), 'MePage'),
});

/** Пользователи (главный пользователь) */
const usersRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/admin/users',
  component: lazyRouteComponent(
    () => import('@/pages/admin-users'),
    'AdminUsersPage'
  ),
});

/** Резервные копии (главный пользователь) */
const backupRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: '/admin/backup',
  component: lazyRouteComponent(
    () => import('@/pages/admin-backup'),
    'AdminBackupPage'
  ),
});

/** Проект */
const projectRoute = createRoute({
  getParentRoute: (): typeof appRoute => appRoute,
  path: 'p/$projectId',
  component: ProjectGuard,
});

/** Вход в проект */
const projectIndexRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: '/',
  component: ProjectEntry,
});

/** Музыка проекта на одном уровне с видео */
const songsRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'songs',
  component: lazyRouteComponent(() => import('@/pages/project'), 'ProjectPage'),
});

/** Дела проекта */
const planRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'plan',
  component: lazyRouteComponent(() => import('@/pages/plan'), 'PlanPage'),
});

/** Календарь проекта */
const calendarRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'calendar',
  validateSearch: parseCalendarSearch,
  component: lazyRouteComponent(
    () => import('@/pages/calendar'),
    'CalendarPage'
  ),
});

/** Заметки проекта */
const notesRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'notes',
  component: lazyRouteComponent(() => import('@/pages/notes'), 'NotesPage'),
});

/** Настройки проекта */
const settingsRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'settings',
  component: lazyRouteComponent(
    () => import('@/pages/project-settings'),
    'ProjectSettingsPage'
  ),
});

/** Песня */
const songRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'songs/$songId',
  component: lazyRouteComponent(() => import('@/pages/song'), 'SongPage'),
});

/** Правка песни */
const songEditRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'songs/$songId/edit',
  component: lazyRouteComponent(
    () => import('@/pages/song-edit'),
    'SongEditPage'
  ),
});

/** Текст песни */
const lyricsRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'songs/$songId/lyrics',
  component: lazyRouteComponent(() => import('@/pages/lyrics'), 'LyricsPage'),
});

/** Этап песни */
const stageRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'songs/$songId/stages/$stageId',
  component: lazyRouteComponent(() => import('@/pages/stage'), 'StagePage'),
});

/** Видео проекта */
const videosRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'videos',
  component: lazyRouteComponent(() => import('@/pages/videos'), 'VideosPage'),
});
/** Производство видео */
const videoRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'videos/$videoId',
  component: lazyRouteComponent(() => import('@/pages/video'), 'VideoPage'),
});
/** Настройки видео */
const videoEditRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'videos/$videoId/edit',
  component: lazyRouteComponent(() => import('@/pages/video'), 'VideoEditPage'),
});
/** Этап видео */
const videoStageRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'videos/$videoId/stages/$stageId',
  component: lazyRouteComponent(
    () => import('@/pages/video-stage'),
    'VideoStagePage'
  ),
});

/** Этапы и заметки без мультимедиа */
const projectTasksRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'tasks',
  component: lazyRouteComponent(
    () => import('@/pages/project-tasks'),
    'ProjectTasksPage'
  ),
});
/** Этап раздела Задачи */
const taskStageRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'tasks/stages/$stageId',
  component: lazyRouteComponent(
    () => import('@/pages/task-stage'),
    'TaskStagePage'
  ),
});

/** Карточка задачи. */
const projectTaskRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'tasks/$taskId',
  component: lazyRouteComponent(
    () => import('@/pages/project-task'),
    'ProjectTaskPage'
  ),
});
/** Настройки задачи. */
const projectTaskEditRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'tasks/$taskId/edit',
  component: lazyRouteComponent(
    () => import('@/pages/project-task'),
    'ProjectTaskEditPage'
  ),
});
/** Совместимость сохраненных ссылок на раздел. */
const legacyOtherRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'other',
  beforeLoad: ({ params }): never => {
    throw redirect({ to: '/p/$projectId/tasks', params });
  },
});
/** Идентификаторы этапов при переносе сохраняются. */
const legacyOtherStageRoute = createRoute({
  getParentRoute: (): typeof projectRoute => projectRoute,
  path: 'other/stages/$stageId',
  beforeLoad: ({ params }): never => {
    throw redirect({ to: '/p/$projectId/tasks/stages/$stageId', params });
  },
});

/** Дерево маршрутов */
const routeTree = rootRoute.addChildren([
  loginRoute,
  setupRoute,
  accessLinkRoute,
  connectRoute,
  appRoute.addChildren([
    indexRoute,
    projectsRoute,
    myPlanRoute,
    unifiedPlanRoute,
    planOverviewRoute,
    unifiedNotesRoute,
    meRoute,
    usersRoute,
    backupRoute,
    projectRoute.addChildren([
      projectIndexRoute,
      songsRoute,
      planRoute,
      calendarRoute,
      notesRoute,
      settingsRoute,
      songRoute,
      songEditRoute,
      lyricsRoute,
      stageRoute,
      videosRoute,
      videoRoute,
      videoEditRoute,
      videoStageRoute,
      projectTasksRoute,
      projectTaskRoute,
      projectTaskEditRoute,
      legacyOtherRoute,
      legacyOtherStageRoute,
      taskStageRoute,
    ]),
  ]),
]);

/** Маршрутизатор приложения */
export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
  /** Свои страницы вместо английской заглушки и белого экрана */
  defaultNotFoundComponent: NotFoundScreen,
  defaultErrorComponent: ErrorScreen,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
