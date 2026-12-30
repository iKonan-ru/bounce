import type { ChangeEvent, FormEvent } from 'react';
import type { AiConnectionsResponse } from '@/shared/api';

/** Подключение ИИ; секреты сервер не отдаёт */
export type AiConnection = Pick<
  AiConnectionsResponse,
  'id' | 'name' | 'created' | 'last_used_at'
>;

/** Приложение ИИ, которое просит доступ */
export interface AiRequest {
  name: string;
  /** Куда вернуться с отказом */
  deny_url: string;
}

/** Пропсы строки подключения */
export interface ConnectionRowProps {
  connection: AiConnection;
  isBusy: boolean;
  onDisconnect: (id: string) => void;
}

/** Пропсы поля, которое можно только скопировать */
export interface CopyFieldProps {
  label: string;
  value: string;
  /** Сообщение после копирования */
  copiedText: string;
  /** Что скрыто за точками до нажатия на глазик; без него значение видно сразу */
  secretName?: string;
}

/** Состояние и действия создания ключа */
export interface UseKeyFormResult {
  name: string;
  /** Готовый ключ; пока не создан - пусто */
  key: string;
  isSubmitDisabled: boolean;
  onNameChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onFormSubmit: (event: FormEvent) => void;
}
