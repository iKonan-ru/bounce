import { useState } from 'react';
import {
  addGroup,
  moveToGroup,
  removeGroup,
  renameGroup,
  togglePin,
  useOpenGroups,
} from '@/entities/project';
import { DragAxis } from '@/features/project-layout';
import type { GroupDialogTarget } from '@/features/project-layout';
import { MULTI_COLUMN_QUERY } from '@/shared/constants';
import { useMediaQuery } from '@/shared/hooks';
import { getNewRecordId } from '@/shared/utils';
import { PAGE_GROUPS_KEY } from '../constants/layout';
import type {
  UseProjectGroupsParams,
  UseProjectGroupsResult,
} from '../types/layout';

/** Группы и закрепление на странице проектов */
export function useProjectGroups({
  layout,
  canArrange,
  onLayoutEdit,
}: UseProjectGroupsParams): UseProjectGroupsResult {
  const { checkIsGroupOpen, onGroupToggle } = useOpenGroups(
    PAGE_GROUPS_KEY,
    false
  );
  const isMultiColumn = useMediaQuery(MULTI_COLUMN_QUERY);
  const [dialogTarget, setDialogTarget] = useState<GroupDialogTarget | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const onDialogSubmit = (name: string): void => {
    setDialogTarget(null);

    if (dialogTarget?.groupId) {
      onLayoutEdit(renameGroup(dialogTarget.groupId, name));

      return;
    }

    const id = getNewRecordId();
    const projectId = dialogTarget?.projectId;
    onLayoutEdit((current) => {
      const next = addGroup(id, name)(current);

      return projectId ? moveToGroup(projectId, id)(next) : next;
    });
  };
  const onDeleteConfirm = (): void => {
    setDeletingId(null);

    if (deletingId) {
      onLayoutEdit(removeGroup(deletingId));
    }
  };

  return {
    actions: {
      groups: layout.groups,
      canArrange,
      onPinToggle: (projectId) => onLayoutEdit(togglePin(projectId)),
      onGroupChange: (projectId, groupId) =>
        onLayoutEdit(moveToGroup(projectId, groupId)),
      onGroupCreate: (projectId) => setDialogTarget({ projectId, name: '' }),
    },
    axis: isMultiColumn ? DragAxis.Row : DragAxis.Column,
    checkIsGroupOpen,
    onGroupToggle,
    dialogTarget,
    onGroupAdd: () => setDialogTarget({ name: '' }),
    onGroupRename: (groupId) =>
      setDialogTarget({
        groupId,
        name: layout.groups.find((group) => group.id === groupId)?.name ?? '',
      }),
    onDialogSubmit,
    onDialogClose: () => setDialogTarget(null),
    deletingGroup: layout.groups.find((group) => group.id === deletingId),
    onGroupDelete: setDeletingId,
    onDeleteOpenChange: (isOpen) => {
      if (!isOpen) {
        setDeletingId(null);
      }
    },
    onDeleteConfirm,
  };
}
