import type { ReactNode } from 'react';
import type { LinkLayoutProps } from '../types/link-layout';
import { Logo } from './logo';

/** Каркас страницы, которую открывает ссылка снаружи, - как у входа */
export function LinkLayout({ title, children }: LinkLayoutProps): ReactNode {
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-8 flex items-center gap-3">
        <Logo />
        <span className="text-2xl font-semibold tracking-tight">Bounce</span>
      </div>
      <h1 className="mb-6 text-xl font-semibold break-words">{title}</h1>
      {children}
    </div>
  );
}
