import {
  Disc3,
  MessagesSquare,
  Film,
  ListChecks,
  Settings,
  CalendarCheck,
  CalendarDays,
} from 'lucide-react';
import { cn } from '@/shared/utils';
import type { SectionItem } from '../types/app-shell';
import { ProjectSection } from '../types/app-shell';

/** Разделы проекта в боковой панели */
export const SECTIONS: readonly SectionItem[] = [
  { id: ProjectSection.Songs, label: 'Музыка', icon: Disc3 },
  { id: ProjectSection.Videos, label: 'Видео', icon: Film },
  { id: ProjectSection.Tasks, label: 'Задачи', icon: ListChecks },
  { id: ProjectSection.Plan, label: 'Дела', icon: CalendarCheck },
  { id: ProjectSection.Calendar, label: 'Календарь', icon: CalendarDays },
  { id: ProjectSection.Notes, label: 'Заметки', icon: MessagesSquare },
  { id: ProjectSection.Settings, label: 'Настройки', icon: Settings },
];

/** Адрес заметок проекта */
export const NOTES_PATH_RE = /^\/p\/[^/]+\/notes/;

/** Адрес дел проекта */
export const PLAN_PATH_RE = /^\/p\/[^/]+\/plan/;

/** Адрес календаря проекта */
export const CALENDAR_PATH_RE = /^\/p\/[^/]+\/calendar/;

/** Адрес настроек проекта */
export const SETTINGS_PATH_RE = /^\/p\/[^/]+\/settings/;

/** Начало адресов страниц администратора */
export const ADMIN_PATH_PREFIX = '/admin';

/** Ключ состояния боковой панели в localStorage */
export const SIDEBAR_KEY = 'bounce.sidebar';

/** Свёрнутые группы проектов в панели на этом устройстве */
export const SIDEBAR_GROUPS_KEY = 'bounce.sidebar.closed-groups';

/** CSS-переменная ширины места панели */
export const SIDEBAR_WIDTH_VAR = '--sidebar';

/** Ширина развёрнутой панели */
export const SIDEBAR_WIDE_WIDTH = '15rem';

/** Ширина панели, свёрнутой до значков */
export const SIDEBAR_NARROW_WIDTH = '4rem';

/** Клавиша, которая закрывает панель поверх страницы */
export const ESCAPE_KEY = 'Escape';

/** Параметры адреса, которые открывают создание проекта */
export const CREATE_PROJECT_SEARCH = { create: true };

/**
 * Содержимое страницы: колонкой во всю высоту, чтобы страница могла прижать свой последний
 * блок к низу (mt-auto)
 */
export const MAIN_CLASS_NAME = cn(
  'mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col px-4 pt-[max(env(safe-area-inset-top),0.75rem)] md:px-8 md:pt-6 lg:px-10',
  'pb-28 md:pb-12'
);
