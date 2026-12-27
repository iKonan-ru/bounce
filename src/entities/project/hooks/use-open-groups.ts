import { useStoredChoice } from '@/shared/hooks';
import { ID_SEPARATOR } from '../constants/layout';
import type { UseOpenGroupsResult } from '../types/layout';

/** Id групп из хранилища */
function parseGroupIds(raw: string | null): string[] {
  return raw ? raw.split(ID_SEPARATOR) : [];
}

/**
 * Какие группы раскрыты: помнит это устройство, у страницы и боковой панели - отдельно
 *
 * В хранилище - только те, что переключили из исходного вида
 */
export function useOpenGroups(
  key: string,
  isOpenAtFirst: boolean
): UseOpenGroupsResult {
  const [toggledIds, setToggledIds] = useStoredChoice<string[]>(
    key,
    parseGroupIds,
    [],
    (ids) => ids.join(ID_SEPARATOR)
  );
  const checkIsGroupOpen = (groupId: string): boolean =>
    toggledIds.includes(groupId) !== isOpenAtFirst;
  const onGroupToggle = (groupId: string): void => {
    setToggledIds(
      toggledIds.includes(groupId)
        ? toggledIds.filter((id) => id !== groupId)
        : [...toggledIds, groupId]
    );
  };

  return { checkIsGroupOpen, onGroupToggle };
}
