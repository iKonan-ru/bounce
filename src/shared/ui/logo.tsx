import type { ReactNode } from 'react';
import type { LogoProps } from '../types/logo';
import { cn } from '../utils/cn';

/** Знак Bounce: медиатор, на нём три сегмента индикатора и "отскок" над ними; тот же - в public/favicon.svg */
export function Logo({ className }: LogoProps): ReactNode {
  const logoClassName = cn('size-10', className);

  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={logoClassName}>
      <path
        d="M32 2.5C41 2.5 46.5 9 51.5 19.5C57 31 61.5 41 61.5 48.5C61.5 58 52 61.5 32 61.5C12 61.5 2.5 58 2.5 48.5C2.5 41 7 31 12.5 19.5C17.5 9 23 2.5 32 2.5Z"
        fill="var(--panel)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <rect
        x="13"
        y="41"
        width="9"
        height="13.3"
        rx="2.2"
        fill="var(--led-green)"
      />
      <rect
        x="27.5"
        y="32"
        width="9"
        height="22.3"
        rx="2.2"
        fill="var(--led-green)"
      />
      <rect
        x="42"
        y="36.5"
        width="9"
        height="17.8"
        rx="2.2"
        fill="var(--led-amber)"
      />
      <circle cx="32" cy="17.3" r="5.6" fill="var(--tape)" />
    </svg>
  );
}
