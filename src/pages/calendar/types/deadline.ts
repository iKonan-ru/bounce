import type { LucideIcon } from 'lucide-react';

/** Срок дела, этапа, публикации или релиза песни в календаре */
export interface Deadline {
  /** Включает вид записи: id разных коллекций могут совпасть */
  id: string;
  /** Дело, этап или публикация в разделе "Дела" либо песня с релизом */
  target: { kind: 'plan'; recordId: string } | { kind: 'song'; songId: string };
  day: string;
  /** Время публикации по часам устройства; у остальных сроков - пусто */
  time: string;
  title: string;
  icon: LucideIcon;
  /** Что это и к чему относится: "Этап · Берег" */
  note: string;
  assignees: readonly string[];
  isOverdue: boolean;
}
