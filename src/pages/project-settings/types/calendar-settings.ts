import type { ProjectAvatarEditorProps } from './project-settings';

/** Календарь включает владелец проекта */
export type CalendarSettingsProps = ProjectAvatarEditorProps;

/** Состояние переключателя календаря */
export interface UseCalendarSettingsResult {
  isEnabled: boolean;
  isDisabled: boolean;
  onChange: (isEnabled: boolean) => void;
}
