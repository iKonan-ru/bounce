import {
  PanelLeftClose,
  PanelLeftOpen,
  FolderOpen,
  FolderPlus,
  Plus,
  Users,
  DatabaseBackup,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { GroupDialog } from '@/features/project-layout';
import { Logo, Avatar, Collapse } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { Link } from '@tanstack/react-router';
import { CREATE_PROJECT_SEARCH } from '../constants/app-shell';
import { useSidebar } from '../hooks/use-sidebar';
import type { SidebarProps } from '../types/app-shell';
import { NavLabel } from './nav-label';
import { SidebarProjects } from './sidebar-projects';

/**
 * Боковая панель (планшет и компьютер)
 *
 * На просторном экране стоит рядом со страницей: развёрнутая или свёрнутая до значков - как
 * оставили. На экране поуже - всегда полоса значков, а развёрнутая ложится поверх страницы и
 * закрывается нажатием мимо, Escape или переходом
 */
export function Sidebar({
  projectId,
  section,
  pathname,
}: SidebarProps): ReactNode {
  const {
    projects,
    canArrange,
    onLayoutEdit,
    avatarUser,
    canCreateProjects,
    isAdmin,
    isWide,
    isFloating,
    itemClassName,
    placeClassName,
    asideClassName,
    headerClassName,
    logoLinkClassName,
    toggleLabel,
    logoTitle,
    projectsLinkClassName,
    newProjectTitle,
    newProjectClassName,
    createClassName,
    canAddGroup,
    newGroupTarget,
    onGroupAddClick,
    onGroupSubmit,
    onGroupDialogClose,
    usersTitle,
    usersClassName,
    backupTitle,
    backupClassName,
    profileTitle,
    profileName,
    profileClassName,
    onToggleClick,
    onBackdropClick,
  } = useSidebar({ pathname });

  return (
    // место панели в строке: на экране поуже - всегда узкая полоса. Поверх страницы панель
    // поднимается вместе с этим местом: sticky - свой слой, z-index внутри него не помогает
    <div className={placeClassName}>
      {isFloating && (
        <button
          type="button"
          aria-label="Свернуть панель"
          tabIndex={-1}
          onClick={onBackdropClick}
          className="fixed inset-0 cursor-default bg-black/20 animate-in fade-in-0"
        />
      )}
      <aside className={asideClassName} data-wide={isWide}>
        <div className={headerClassName}>
          <Link to="/projects" title={logoTitle} className={logoLinkClassName}>
            <Logo className="size-7 shrink-0" />
            <NavLabel text="Bounce" isWide={isWide} />
          </Link>
          <button
            type="button"
            onClick={onToggleClick}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={isWide}
            className="sidebar-toggle absolute flex size-8 items-center justify-center rounded-lg text-dim hover:bg-groove/60 hover:text-ink"
          >
            {isWide ? (
              <PanelLeftClose className="size-4" />
            ) : (
              <PanelLeftOpen className="size-4" />
            )}
          </button>
        </div>

        <div className="flex flex-col gap-1">
          <Link
            to="/projects"
            title={isWide ? undefined : 'Проекты'}
            className={projectsLinkClassName}
          >
            <FolderOpen className="size-4 shrink-0" strokeWidth={1.75} />
            <NavLabel text="Проекты" isWide={isWide} />
          </Link>
        </div>
        <nav
          aria-label="Проекты"
          className="flex flex-col gap-1 border-t border-border/70 pt-4 dark:border-border/50"
        >
          {projects && (
            <SidebarProjects
              projects={projects}
              canArrange={canArrange}
              onLayoutEdit={onLayoutEdit}
              currentProjectId={projectId}
              section={section}
              isWide={isWide}
              itemClassName={itemClassName}
            />
          )}
          {(canAddGroup || canCreateProjects) && (
            <Collapse isOpen={isWide}>
              <div className={createClassName}>
                {canAddGroup && (
                  <button
                    type="button"
                    onClick={onGroupAddClick}
                    className={cn(newProjectClassName, 'w-full')}
                  >
                    <FolderPlus
                      className="size-4 shrink-0"
                      strokeWidth={1.75}
                    />
                    <NavLabel text="Новая группа" isWide={isWide} />
                  </button>
                )}
                {canCreateProjects && (
                  <Link
                    to="/projects"
                    search={CREATE_PROJECT_SEARCH}
                    title={newProjectTitle}
                    className={newProjectClassName}
                  >
                    <Plus className="size-4 shrink-0" />
                    <NavLabel text="Новый проект" isWide={isWide} />
                  </Link>
                )}
              </div>
            </Collapse>
          )}
        </nav>

        <div className="mt-auto flex flex-col gap-1">
          {isAdmin && (
            <>
              <Link
                to="/admin/users"
                title={usersTitle}
                className={usersClassName}
              >
                <Users className="size-4 shrink-0" />
                <NavLabel text="Пользователи" isWide={isWide} />
              </Link>
              <Link
                to="/admin/backup"
                title={backupTitle}
                className={backupClassName}
              >
                <DatabaseBackup className="size-4 shrink-0" />
                <NavLabel text="Резервная копия" isWide={isWide} />
              </Link>
            </>
          )}
          <Link to="/me" title={profileTitle} className={profileClassName}>
            <Avatar user={avatarUser} className="size-7 shrink-0 text-xs" />
            <NavLabel text={profileName} isWide={isWide} />
          </Link>
        </div>
      </aside>
      {newGroupTarget && (
        <GroupDialog
          target={newGroupTarget}
          onSubmit={onGroupSubmit}
          onClose={onGroupDialogClose}
        />
      )}
    </div>
  );
}
