import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DoneMarkProps } from '../types/done-check';

/** Отметка "сделано" для тех, кому отмечать нельзя: галочка или точка, на кнопку не похожа */
export function DoneMark({ checked }: DoneMarkProps): ReactNode {
  const label = checked ? 'Сделано' : 'Не сделано';

  return (
    <span
      role="img"
      aria-label={label}
      className="flex size-6 shrink-0 items-center justify-center text-dim"
    >
      {checked ? (
        <Check className="size-4" />
      ) : (
        <span className="size-1.5 rounded-full bg-dim/60" />
      )}
    </span>
  );
}
