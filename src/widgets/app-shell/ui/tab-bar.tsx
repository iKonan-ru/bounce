import { Check, Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectAvatar } from '@/entities/project';
import { useSegmentedIndicator } from '@/shared/hooks';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui';
import { cn } from '@/shared/utils';
import { Link } from '@tanstack/react-router';
import { useTabBar } from '../hooks/use-tab-bar';
import type {
  MobileTabProps,
  MoreTabProps,
  TabBarProps,
} from '../types/app-shell';
import {
  getAriaCurrent,
  getTabClassName,
  getTabPillClassName,
} from '../utils/app-shell';

/** Пункт сохраняет положение при переходе между проектом, планом и профилем */
function TabBarItem({ item }: MobileTabProps): ReactNode {
  const Icon = item.icon;
  const ariaCurrent = getAriaCurrent(item.isCurrent);
  const className = getTabClassName(item.isCurrent);
  const pillClassName = getTabPillClassName(item.isCurrent);
  const ariaLabel = item.project ? `Проекты: ${item.label}` : item.label;

  return (
    <li className="min-w-0">
      <Link
        {...item.link}
        aria-current={ariaCurrent}
        aria-label={ariaLabel}
        title={item.label}
        className={className}
      >
        <span className={pillClassName} data-selected={item.isCurrent}>
          {item.project ? (
            <ProjectAvatar
              project={item.project}
              className="size-6 rounded-md text-xs transition-transform duration-200 group-active/tab:scale-90 motion-reduce:transition-none"
            />
          ) : (
            <Icon
              className="size-5 transition-transform duration-200 group-active/tab:scale-90 motion-reduce:transition-none"
              strokeWidth={1.75}
            />
          )}
        </span>
        <span className="max-w-full truncate">{item.label}</span>
      </Link>
    </li>
  );
}

/** Остальные разделы проекта, когда все в ряд не помещаются */
function MoreTab({ items }: MoreTabProps): ReactNode {
  const isCurrent = items.some((item) => item.isCurrent);

  return (
    <li className="min-w-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(getTabClassName(isCurrent), 'w-full')}
          >
            <span
              className={getTabPillClassName(isCurrent)}
              data-selected={isCurrent}
            >
              <Ellipsis
                className="size-5 transition-transform duration-200 group-active/tab:scale-90 motion-reduce:transition-none"
                strokeWidth={1.75}
              />
            </span>
            <span className="max-w-full truncate">Ещё</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end">
          {items.map((item) => {
            const Icon = item.icon;

            return (
              <DropdownMenuItem
                key={item.label}
                asChild
                className="min-h-11 gap-2.5"
              >
                <Link
                  {...item.link}
                  aria-current={getAriaCurrent(item.isCurrent)}
                >
                  <Icon className="size-4" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.isCurrent && <Check className="size-4 shrink-0" />}
                </Link>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

/** Одно нижнее меню на всех страницах приложения */
export function TabBar(props: TabBarProps): ReactNode {
  const { tabs, more } = useTabBar(props);
  const groupRef = useSegmentedIndicator<HTMLElement>();

  return (
    <nav
      ref={groupRef}
      aria-label="Разделы"
      className="mobile-tab-bar segmented-motion fixed inset-x-0 bottom-0 z-40 border-t bg-console/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden [html[data-typing]_&]:hidden"
    >
      <span aria-hidden="true" className="segmented-indicator" />
      <ul className="grid auto-cols-fr grid-flow-col">
        {tabs.map((item) => (
          <TabBarItem key={item.project ? 'Проекты' : item.label} item={item} />
        ))}
        {more.length > 0 && <MoreTab items={more} />}
      </ul>
    </nav>
  );
}
