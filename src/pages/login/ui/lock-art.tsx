import type { ReactNode } from 'react';

/** Рисунок "доступ закрыт": замок с погасшими индикаторами знака Bounce */
export function LockArt(): ReactNode {
  return (
    <svg viewBox="0 0 288 168" aria-hidden="true" className="w-full">
      <circle cx="144" cy="84" r="82" fill="var(--groove)" opacity="0.55" />
      <path
        d="M116 74V52A28 28 0 0 1 172 52V74"
        fill="none"
        stroke="var(--tape)"
        strokeWidth="11"
      />
      <rect
        x="92"
        y="68"
        width="104"
        height="82"
        rx="20"
        fill="var(--panel)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <g fill="var(--led-off)">
        <rect x="119" y="110" width="12" height="20" rx="3" />
        <rect x="138" y="96" width="12" height="34" rx="3" />
        <rect x="157" y="103" width="12" height="27" rx="3" />
      </g>
      <circle cx="178" cy="84" r="4" fill="var(--led-red)" />
    </svg>
  );
}
