import { ArrowRightLeft, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectAvatar, ProjectDirection } from '@/entities/project';
import { InviteButton, InviteList } from '@/features/access-links';
import { InlineTitle } from '@/features/mentions';
import { ProjectLinksEditor } from '@/features/project-links';
import { MembersPicker } from '@/features/project-members';
import {
  PageHeader,
  Loading,
  Section,
  Button,
  ConfirmDialog,
  MenuSelect,
  Segmented,
} from '@/shared/ui';
import { PromoTemplate } from '@/widgets/promo-template';
import { SETTINGS_TABS, TITLE_MAX_LENGTH } from '../constants/project-settings';
import { useDeleteProject } from '../hooks/use-delete-project';
import { useMembers } from '../hooks/use-members';
import { useProjectAvatarEditor } from '../hooks/use-project-avatar-editor';
import { useProjectSettingsPage } from '../hooks/use-project-settings-page';
import { useSettingsTab } from '../hooks/use-settings-tab';
import { useTransferProject } from '../hooks/use-transfer-project';
import type {
  ProjectAvatarEditorProps,
  MembersProps,
  DeleteProjectProps,
  TransferProjectProps,
} from '../types/project-settings';
import { CalendarSettings } from './calendar-settings';
import { DirectionsSettings } from './directions-settings';
import { Template } from './template';

/** Настройки проекта: название, картинка, участники, ссылки, шаблоны этапов и продвижения */
export function ProjectSettingsPage(): ReactNode {
  const {
    projectId,
    project,
    isPending,
    crumbs,
    isOwner,
    canEdit,
    isTitleEditable,
    name,
    onNameSave,
  } = useProjectSettingsPage();

  const { tab, onTabChange } = useSettingsTab(projectId);

  const editableTitle = (
    <InlineTitle
      value={name}
      label="Переименовать проект"
      maxLength={TITLE_MAX_LENGTH}
      onSave={onNameSave}
    />
  );
  const title = isTitleEditable ? editableTitle : name;
  const headerMedia = project && (
    <ProjectAvatarEditor project={project} isOwner={isOwner} />
  );

  return (
    <>
      {/* картинка и название - крупно: сразу видно, какой проект настраиваем; владелец правит их здесь же */}
      <PageHeader
        crumbs={crumbs}
        media={headerMedia}
        title={title}
        meta="Настройки проекта"
      />
      {isPending && <Loading className="h-60 rounded-xl" />}
      {project && (
        <div className="flex max-w-3xl flex-col gap-6">
          <Segmented
            label="Раздел настроек"
            options={SETTINGS_TABS}
            value={tab}
            onChange={onTabChange}
            className="w-full sm:w-96"
          />
          {tab === 'general' && (
            <div
              key="general"
              className="motion-panel flex flex-col gap-8 text-sm"
            >
              <Section
                title="Участники"
                action={isOwner && <InviteButton projectId={projectId} />}
              >
                <Members project={project} isOwner={isOwner} />
              </Section>
              {isOwner && <InviteList projectId={projectId} />}
              <CalendarSettings project={project} isOwner={isOwner} />
              {isOwner && (
                <div className="flex flex-col gap-2">
                  <TransferProject project={project} />
                  <DeleteProject project={project} />
                </div>
              )}
            </div>
          )}
          {tab === 'music' && (
            <div
              key="music"
              className="motion-panel flex flex-col gap-8 text-sm"
            >
              <DirectionsSettings
                project={project}
                isOwner={isOwner}
                direction={ProjectDirection.music}
              />
              {project.directions.includes(ProjectDirection.music) && (
                <>
                  <div id="music-templates">
                    <Template projectId={projectId} isEditable={canEdit} />
                  </div>
                  {project.music_release_enabled && (
                    <>
                      <PromoTemplate projectId={projectId} canEdit={canEdit} />
                      <div id="music-links">
                        <Section title="Ссылки">
                          <ProjectLinksEditor
                            project={project}
                            isEditable={isOwner}
                            direction={ProjectDirection.music}
                          />
                        </Section>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
          {tab === 'tasks' && (
            <DirectionsSettings
              project={project}
              isOwner={isOwner}
              direction={ProjectDirection.other}
            />
          )}
          {tab === 'video' && (
            <div
              key="video"
              className="motion-panel flex flex-col gap-8 text-sm"
            >
              <DirectionsSettings
                project={project}
                isOwner={isOwner}
                direction={ProjectDirection.video}
              />
              {project.directions.includes(ProjectDirection.video) && (
                <>
                  <div id="video-templates">
                    <Template
                      projectId={projectId}
                      isEditable={canEdit}
                      direction={ProjectDirection.video}
                    />
                  </div>
                  <div id="video-links">
                    <Section title="Площадки">
                      <ProjectLinksEditor
                        project={project}
                        isEditable={isOwner}
                        direction={ProjectDirection.video}
                      />
                    </Section>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Картинка проекта в шапке настроек: владелец загружает, заменяет и убирает её */
function ProjectAvatarEditor({
  project,
  isOwner,
}: ProjectAvatarEditorProps): ReactNode {
  const { onAvatarPick, onAvatarRemove, pendingAvatar } =
    useProjectAvatarEditor({
      project,
      isOwner,
    });

  return (
    <ProjectAvatar
      project={project}
      isInteractive
      onPick={onAvatarPick}
      pending={pendingAvatar}
      canReplace={isOwner}
      onRemove={onAvatarRemove}
      className="size-20 rounded-xl text-3xl md:size-28 md:text-4xl"
    />
  );
}

/** Участники проекта: роли меняет только владелец */
function Members({ project, isOwner }: MembersProps): ReactNode {
  const { roles, uploaders, isSaving, onRoleChange, onUploadChange } =
    useMembers(project);

  return (
    <MembersPicker
      ownerId={project.owner}
      value={roles}
      onRoleChange={onRoleChange}
      uploaders={uploaders}
      onUploadChange={onUploadChange}
      readOnly={!isOwner}
      disabled={isSaving}
    />
  );
}

/** Кнопка передачи проекта другому участнику (только владелец); передать некому - кнопки нет */
function TransferProject({ project }: TransferProjectProps): ReactNode {
  const {
    options,
    ownerId,
    isConfirming,
    setIsConfirming,
    isTransferring,
    onOwnerChange,
    onTransferClick,
    onTransferConfirm,
  } = useTransferProject(project);
  const confirmTitle = `Передать проект "${project.name}"?`;

  if (options.length === 0) {
    return null;
  }

  return (
    <div>
      <Button variant="ghost" onClick={onTransferClick}>
        <ArrowRightLeft data-icon="inline-start" />
        Передать проект
      </Button>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={confirmTitle}
        description="Участниками и настройками будет управлять новый владелец, вы останетесь редактором. Вернуть проект сможет только он."
        confirmLabel="Передать"
        isBusy={isTransferring}
        onConfirm={onTransferConfirm}
      >
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm font-medium">Новый владелец</span>
          <MenuSelect
            label="Новый владелец"
            value={ownerId}
            options={options}
            disabled={isTransferring}
            onChange={onOwnerChange}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}

/** Кнопка удаления проекта (только владелец) */
function DeleteProject({ project }: DeleteProjectProps): ReactNode {
  const {
    isConfirming,
    setIsConfirming,
    isRemoving,
    onDeleteClick,
    onDeleteConfirm,
  } = useDeleteProject(project);
  const confirmTitle = `Удалить проект "${project.name}"?`;

  return (
    <div className="lg:col-span-2">
      <Button
        variant="ghost"
        className="text-led-red hover:bg-led-red/10 hover:text-led-red"
        onClick={onDeleteClick}
      >
        <Trash2 data-icon="inline-start" />
        Удалить проект
      </Button>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={confirmTitle}
        description="Удалятся все материалы, этапы, публикации, файлы и заметки проекта."
        confirmLabel="Удалить навсегда"
        isBusy={isRemoving}
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
