import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/entities/project';
import { projectsQuery } from '@/entities/project';
import type * as SharedHooks from '@/shared/hooks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTabBar } from '../src/widgets/app-shell/hooks/use-tab-bar';
import type {
  MobileTab,
  TabBarProps,
} from '../src/widgets/app-shell/types/app-shell';
import { ProjectSection } from '../src/widgets/app-shell/types/app-shell';

vi.mock('@/shared/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof SharedHooks>()),
  useMe: () => ({ id: 'me' }),
}));

/** Минимальное описание доступного или закрытого проекта */
function createProject(id: string, owner = 'me'): Project {
  return { id, owner, name: id, directions: ['music'] } as Project;
}

/** Ссылка пункта меню */
function createTabLink(tab: MobileTab): ReactNode {
  return createElement(
    'a',
    {
      key: tab.label,
      href:
        'params' in tab.link
          ? tab.link.to.replace('$projectId', tab.link.params.projectId)
          : tab.link.to,
      'aria-current': tab.isCurrent ? 'page' : undefined,
    },
    tab.label
  );
}

/** Проверяем реальные ссылки, построенные мобильной навигацией; за чертой - меню "Ещё" */
function Navigation(props: TabBarProps) {
  const { tabs, more } = useTabBar(props);

  return createElement(
    'nav',
    {},
    tabs.map(createTabLink),
    createElement('hr'),
    more.map(createTabLink)
  );
}

/** Изолированный кэш без запросов к серверу */
function renderNavigation(props: TabBarProps, projects: Project[]): string {
  const client = new QueryClient();
  client.setQueryData(projectsQuery.queryKey, projects);
  const html = renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(Navigation, props)
    )
  );
  client.clear();

  return html;
}

afterEach(() => vi.unstubAllGlobals());

describe('навигация только внутри проектов', () => {
  it('музыка, дела и заметки открываются в текущем проекте, а не в ранее выбранном', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'old' });
    const projects = [createProject('current'), createProject('old')];
    for (const section of [
      ProjectSection.Songs,
      ProjectSection.Plan,
      ProjectSection.Notes,
    ]) {
      const html = renderNavigation(
        { projectId: 'current', section, pathname: `/p/current/${section}` },
        projects
      );
      expect(html).toContain('href="/p/current/songs"');
      expect(html).toContain('href="/p/current/plan"');
      expect(html).toContain('href="/p/current/notes"');
      expect(html).toContain('href="/projects">current</a>');
      expect(html).not.toContain('/p/old/');
    }
  });

  it('вне проекта использует последний доступный проект', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'last' });
    const html = renderNavigation(
      { projectId: undefined, section: undefined, pathname: '/projects' },
      [createProject('last')]
    );
    expect(html).toContain('href="/p/last/plan"');
    expect(html).toContain('href="/p/last/notes"');
    expect(html).toContain('href="/projects" aria-current="page">last</a>');
  });

  it('без выбранного проекта или после отзыва доступа остается только выбор проекта', () => {
    for (const remembered of [null, 'closed']) {
      vi.stubGlobal('localStorage', { getItem: () => remembered });
      const html = renderNavigation(
        { projectId: undefined, section: undefined, pathname: '/projects' },
        [createProject('closed', 'other')]
      );
      expect(html.match(/<a /g)).toHaveLength(1);
      expect(html).toContain(
        'href="/projects" aria-current="page">Проекты</a>'
      );
    }
  });

  it('показывает отдельные вкладки только для включенных направлений', () => {
    for (const directions of [
      [],
      ['music'],
      ['video'],
      ['music', 'video'],
      ['other'],
      ['music', 'video', 'other'],
    ] as const) {
      const project = {
        ...createProject('current'),
        directions: [...directions],
      };
      const html = renderNavigation(
        {
          projectId: 'current',
          section: ProjectSection.Plan,
          pathname: '/p/current/plan',
        },
        [project]
      );
      expect(html.includes('>Музыка</a>')).toBe(
        directions.some((direction) => direction === 'music')
      );
      expect(html.includes('>Видео</a>')).toBe(
        directions.some((direction) => direction === 'video')
      );
      expect(html.includes('>Задачи</a>')).toBe(
        directions.some((direction) => direction === 'other')
      );
      expect(html).not.toContain('Материалы');
      expect(html.match(/<a /g)).toHaveLength(3 + directions.length);
    }
  });

  it('прячет общие разделы под "Ещё", только когда в проекте включено всё', () => {
    const everything = ['music', 'video', 'other'] as Project['directions'];
    for (const [directions, isCalendarOn, expected] of [
      [everything, true, ['Дела', 'Календарь', 'Заметки']],
      [everything, false, []],
      [['music', 'video'], true, []],
    ] as const) {
      const project = {
        ...createProject('current'),
        directions: [...directions],
        calendar_enabled: isCalendarOn,
      };
      const html = renderNavigation(
        {
          projectId: 'current',
          section: ProjectSection.Calendar,
          pathname: '/p/current/calendar',
        },
        [project]
      );
      const more = html.split('<hr/>')[1] ?? '';
      expect([...more.matchAll(/>([^<]+)<\/a>/g)].map(([, label]) => label))
        // порядок тот же, что в боковой панели
        .toEqual(expected);
      expect(html.includes('href="/p/current/calendar"')).toBe(isCalendarOn);
    }
  });

  it('подсвечивает музыку и видео независимо, включая вложенные страницы', () => {
    const project = {
      ...createProject('current'),
      directions: ['music', 'video'] as Project['directions'],
    };
    for (const [section, label] of [
      [ProjectSection.Songs, 'Музыка'],
      [ProjectSection.Videos, 'Видео'],
    ] as const) {
      const html = renderNavigation(
        {
          projectId: 'current',
          section,
          pathname: `/p/current/${section}/item`,
        },
        [project]
      );
      expect(html).toContain(`aria-current="page">${label}</a>`);
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toContain('href="/p/current/songs"');
      expect(html).toContain('href="/p/current/videos"');
    }
    const settings = renderNavigation(
      {
        projectId: 'current',
        section: ProjectSection.Settings,
        pathname: '/p/current/settings',
      },
      [project]
    );
    expect(settings).not.toContain('aria-current="page"');
  });
});
