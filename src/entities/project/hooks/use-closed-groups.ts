import { useStoredChoice } from '@/shared/hooks';
import { ID_SEPARATOR } from '../constants/layout';
import type { UseClosedGroupsResult } from '../types/layout';

/** Id свёрнутых групп из хранилища */
function parseClosedIds(raw: string | null): string[] {
  return raw ? raw.split(ID_SEPARATOR) : [];
}

/** Какие группы свёрнуты: помнит это устройство, у страницы и боковой панели - отдельно */
export function useClosedGroups(key: string): UseClosedGroupsResult {
  const [closedIds, setClosedIds] = useStoredChoice<string[]>(
    key,
    parseClosedIds,
    [],
    (ids) => ids.join(ID_SEPARATOR)
  );
  const checkIsGroupOpen = (groupId: string): boolean =>
    !closedIds.includes(groupId);
  const onGroupToggle = (groupId: string): void => {
    setClosedIds(
      checkIsGroupOpen(groupId)
        ? [...closedIds, groupId]
        : closedIds.filter((id) => id !== groupId)
    );
  };

  return { checkIsGroupOpen, onGroupToggle };
}
