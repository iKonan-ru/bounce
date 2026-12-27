import { useEffect, useRef, useState } from 'react';
import {
  addGroup,
  moveToGroup,
  removeGroup,
  renameGroup,
  setOrder,
  togglePin,
  useClosedGroups,
} from '@/entities/project';
import { getNewRecordId, moveItemById } from '@/shared/utils';
import { PAGE_GROUPS_KEY } from '../constants/layout';
import type {
  GroupDialogTarget,
  UseProjectGroupsParams,
  UseProjectGroupsResult,
} from '../types/layout';
import { OrderPart } from '../types/layout';

/** Группы, закрепление и порядок на странице проектов */
export function useProjectGroups({
  arranged,
  layout,
  canArrange,
  onLayoutEdit,
}: UseProjectGroupsParams): UseProjectGroupsResult {
  const { checkIsGroupOpen, onGroupToggle } = useClosedGroups(PAGE_GROUPS_KEY);
  const [dialogTarget, setDialogTarget] = useState<GroupDialogTarget | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
  const orderRef = useRef<HTMLDivElement>(null);
  const orderToggleRef = useRef<HTMLButtonElement>(null);

  // порядок сохраняется сразу; нажатие мимо списков и Escape только закрывают режим
  useEffect(() => {
    if (!isOrdering) {
      return;
    }

    const onDocumentPointerDown = ({ target }: PointerEvent): void => {
      const isInside =
        target instanceof Node &&
        [orderRef, orderToggleRef].some((ref) => ref.current?.contains(target));

      if (!isInside) {
        setIsOrdering(false);
      }
    };
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      // Escape во время перетаскивания с клавиатуры отменяет только его
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setIsOrdering(false);
      }
    };
    document.addEventListener('pointerdown', onDocumentPointerDown);
    document.addEventListener('keydown', onDocumentKeyDown);

    return () => {
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      document.removeEventListener('keydown', onDocumentKeyDown);
    };
  }, [isOrdering]);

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
  const onOrderChange: UseProjectGroupsResult['onOrderChange'] = (
    groupId,
    part,
    from,
    to
  ) => {
    const group = arranged?.items.find((item) => item.id === groupId)?.group;
    const pinned = (group ?? arranged)?.pinned ?? [];
    const rest = group?.projects ?? arranged?.items ?? [];
    const isPinnedPart = part === OrderPart.Pinned;
    const ordered = [
      ...(isPinnedPart ? moveItemById(pinned, from, to) : pinned),
      ...(isPinnedPart ? rest : moveItemById<{ id: string }>(rest, from, to)),
    ];
    onLayoutEdit(
      setOrder(
        groupId,
        ordered.map((item) => item.id)
      )
    );
  };
  // переставлять есть что, если хотя бы в одном списке два элемента
  const canOrder =
    canArrange &&
    arranged !== undefined &&
    [arranged, ...arranged.items.flatMap((item) => item.group ?? [])].some(
      (list) =>
        list.pinned.length > 1 ||
        ('items' in list ? list.items : list.projects).length > 1
    );

  return {
    actions: {
      groups: layout.groups,
      canArrange,
      onPinToggle: (projectId) => onLayoutEdit(togglePin(projectId)),
      onGroupChange: (projectId, groupId) =>
        onLayoutEdit(moveToGroup(projectId, groupId)),
      onGroupCreate: (projectId) => setDialogTarget({ projectId, name: '' }),
    },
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
    canOrder,
    isOrdering: isOrdering && canOrder,
    orderRef,
    orderToggleRef,
    onOrderToggle: () => setIsOrdering((value) => !value),
    onOrderChange,
  };
}
