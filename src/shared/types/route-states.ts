import type { ReactNode } from 'react';

/** Пропсы экрана-заглушки */
export interface ScreenProps {
  /** Рисунок над заголовком; с ним экран занимает всю высоту */
  art?: ReactNode;
  title: string;
  /** Пояснение под заголовком */
  text: string;
  /** Кнопки: куда идти дальше */
  children: ReactNode;
}
