import type { ChangeEvent } from 'react';
import { projectQuery, ProjectDirection } from '@/entities/project';
import {
  getServiceById,
  MUSIC_SERVICES,
  ServiceIcon,
} from '@/entities/service';
import { useDraft } from '@/shared/hooks';
import type { MenuOption } from '@/shared/types';
import { useQuery } from '@tanstack/react-query';
import type { PublicationFieldsProps } from '../types/publishing';

/** Аккаунты видео проекта, набираемое время и один ответственный */
export function usePublicationFields({
  projectId,
  account,
  schedule,
  onTimeChange,
  onAssigneeChange,
}: PublicationFieldsProps) {
  const project = useQuery(projectQuery(projectId));
  const accounts = (project.data?.links ?? []).filter((link) =>
    link.directions.includes(ProjectDirection.video)
  );
  const accountOptions: MenuOption<string>[] = accounts.map((link) => {
    const service = getServiceById(MUSIC_SERVICES, link.service);

    return {
      value: link.id,
      label: link.name || service?.name || link.service,
      hint: service?.name ?? link.service,
      icon: service && <ServiceIcon service={service} className="size-4" />,
    };
  });

  if (!accounts.some((link) => link.id === account)) {
    accountOptions.unshift({ value: account, label: 'Выбрать аккаунт' });
  }

  // время уходит, когда его набрали целиком, а не на каждую цифру
  const time = useDraft(schedule.time);
  const onTimeInput = (event: ChangeEvent<HTMLInputElement>): void =>
    time.setDraft(event.target.value);
  const onTimeBlur = (): void => {
    if (time.finish()) {
      onTimeChange(time.draft);
    }
  };
  // ответственный у публикации видео один: новый выбор заменяет прежний
  const onPeopleChange = (ids: string[]): void =>
    onAssigneeChange(ids.at(-1) ?? '');

  return {
    accountOptions,
    time: time.draft,
    onTimeInput,
    onTimeFocus: time.start,
    onTimeBlur,
    onPeopleChange,
  };
}
