import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { User } from '@/entities/user';
import type { PlanItem } from './plan';

/** К чему относится дело: значок направления и название песни, видео или задачи */
export interface PlanSource {
  icon: LucideIcon;
  title: string;
}

/** Пропсы строки дел */
export interface PlanRowProps {
  /** Слева: кружок отметки или значок публикации */
  mark: ReactNode;
  title: string;
  source?: PlanSource | undefined;
  /** Срок в формате PocketBase; пустая строка - без срока */
  due: string;
  /** Кто делает; пусто - аватаров нет */
  people: readonly User[];
  /** Дело сделано: название приглушено, срок не краснеет */
  isDone: boolean;
  /** Строка стоит в группе срока: "сегодня" есть в её заголовке */
  isGrouped: boolean;
  onOpen: () => void;
}

/** Пропсы строки дела или этапа */
export interface WorkRowProps {
  item: PlanItem;
  projectId: string;
  /** Можно отмечать */
  canWork: boolean;
  /** Показать, кто делает */
  showPeople: boolean;
  isGrouped: boolean;
  onOpen: () => void;
}

/** Данные и действия строки дела или этапа */
export interface UseWorkRowResult {
  title: string;
  source: PlanSource | undefined;
  /** Отметка стоит: дело сделано или уже уходит из списка */
  isChecked: boolean;
  isLeaving: boolean;
  onDoneChange: (isDone: boolean) => void;
}
