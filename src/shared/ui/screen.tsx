import type { ReactNode } from 'react';
import type { ScreenProps } from '../types/route-states';
import { cn } from '../utils/cn';

/** Экран-заглушка по центру: рисунок, заголовок, пояснение и кнопки */
export function Screen({ art, title, text, children }: ScreenProps): ReactNode {
  const screenClassName = cn(
    'mx-auto flex max-w-md flex-col items-center justify-center gap-3 px-4 text-center',
    art ? 'min-h-dvh animate-enter py-10' : 'min-h-[60dvh]'
  );
  const titleClassName = cn('font-semibold text-balance', {
    'text-xl': !art,
    'text-2xl tracking-tight': art,
  });

  return (
    <main className={screenClassName}>
      {art && <div className="mb-5 w-full max-w-72">{art}</div>}
      <h1 className={titleClassName}>{title}</h1>
      <p className="text-pretty text-dim">{text}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>
    </main>
  );
}
