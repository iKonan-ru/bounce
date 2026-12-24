import type { ChangeEvent, FormEvent } from 'react';
import type { MemberRole } from '@/entities/project';
import type { AccessLinksResponse } from '@/shared/api';

/** Приглашение, которое ещё не приняли */
export type Invite = Omit<AccessLinksResponse, 'token_hash'>;

/** Кого и с каким доступом пригласить */
export interface NewInvite {
  name: string;
  role: MemberRole;
  canUpload: boolean;
}

/** Приглашение глазами того, кто открыл ссылку */
export interface InviteView {
  kind: 'invite';
  name: string;
  role: MemberRole;
  project: string;
  author: string;
}

/** Ссылка для нового пароля глазами того, кто её открыл */
export interface PasswordView {
  kind: 'password';
  username: string;
}

/** Что открыла ссылка */
export type LinkView = InviteView | PasswordView;

/** Новая учётная запись по приглашению */
export interface Registration {
  username: string;
  name: string;
  password: string;
}

/** Пропсы кнопки приглашения и списка приглашений */
export interface ProjectInvitesProps {
  projectId: string;
}

/** Пропсы окна приглашения */
export interface InviteDialogProps extends ProjectInvitesProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/** Пропсы формы приглашения */
export interface InviteFormProps extends ProjectInvitesProps {
  onClose: () => void;
}

/** Состояние и действия формы приглашения */
export interface UseInviteFormResult extends NewInvite {
  /** Готовая ссылка; пока не создана - пусто */
  url: string;
  hasUploadChoice: boolean;
  isSubmitDisabled: boolean;
  onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRoleChange: (role: MemberRole) => void;
  onUploadChange: (canUpload: boolean) => void;
  onFormSubmit: (event: FormEvent) => void;
}

/** Пропсы готовой ссылки */
export interface LinkShareProps {
  url: string;
}

/** Пропсы строки приглашения */
export interface InviteRowProps {
  invite: Invite;
  isBusy: boolean;
  onRevoke: (id: string) => void;
}
