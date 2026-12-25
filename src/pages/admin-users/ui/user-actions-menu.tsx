import { MoreVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  DropdownMenuItem,
  DropdownMenu,
  DropdownMenuTrigger,
  Button,
  DropdownMenuContent,
} from '@/shared/ui';
import type { UserActionsMenuProps } from '../types/admin-users';

/** Меню действий с учётной записью */
export function UserActionsMenu({
  user,
  isSelf,
  isAdmin,
  isBusy,
  canSendPasswordLink,
  onCreatorToggleSelect,
  onPasswordSelect,
  onPasswordLinkSelect,
  onTotpSelect,
  onUnblockSelect,
  onBlockSelect,
  onDeleteSelect,
}: UserActionsMenuProps): ReactNode {
  const actionsLabel = `Действия: ${user.name}`;
  const creatorLabel = user.can_create_projects
    ? 'Убрать право создавать проекты'
    : 'Дать право создавать проекты';
  const unblockItem = (
    <DropdownMenuItem onSelect={onUnblockSelect}>
      Разблокировать
    </DropdownMenuItem>
  );
  const blockItem = (
    <DropdownMenuItem onSelect={onBlockSelect}>Заблокировать</DropdownMenuItem>
  );
  const switchItem = user.disabled ? unblockItem : blockItem;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={actionsLabel}
          disabled={isBusy}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {isAdmin && !user.is_admin && (
          <DropdownMenuItem onSelect={onCreatorToggleSelect}>
            {creatorLabel}
          </DropdownMenuItem>
        )}
        {/* свой пароль меняют в профиле - со старым паролем */}
        {isAdmin && !isSelf && (
          <DropdownMenuItem onSelect={onPasswordSelect}>
            Задать пароль
          </DropdownMenuItem>
        )}
        {canSendPasswordLink && (
          <DropdownMenuItem onSelect={onPasswordLinkSelect}>
            Ссылка для нового пароля
          </DropdownMenuItem>
        )}
        {isAdmin && user.totp_enabled && (
          <DropdownMenuItem onSelect={onTotpSelect}>
            Сбросить 2FA
          </DropdownMenuItem>
        )}
        {isAdmin && !isSelf && switchItem}
        {!isSelf && (
          <DropdownMenuItem variant="destructive" onSelect={onDeleteSelect}>
            Удалить
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
