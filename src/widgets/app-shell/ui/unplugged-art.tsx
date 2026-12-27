import type { ReactNode } from 'react';

/** Рисунок "нет связи": штекер выдернут из пульта, индикаторы погасли */
export function UnpluggedArt(): ReactNode {
  return (
    <svg viewBox="0 0 288 168" aria-hidden="true" className="w-full">
      <defs>
        <linearGradient
          id="unplugged-cable"
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="44"
        >
          <stop stopColor="var(--tape)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--tape)" />
        </linearGradient>
      </defs>
      <circle cx="144" cy="84" r="82" fill="var(--groove)" opacity="0.55" />
      <rect
        x="172"
        y="26"
        width="104"
        height="116"
        rx="18"
        fill="var(--panel)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <circle cx="200" cy="84" r="15" fill="var(--led-off)" />
      {/* отверстие гнезда тёмное в обеих темах */}
      <circle cx="200" cy="84" r="7.5" fill="#161a22" />
      <g fill="var(--led-off)">
        <rect x="230" y="50" width="10" height="68" rx="3" />
        <rect x="248" y="50" width="10" height="68" rx="3" />
      </g>
      <circle
        cx="200"
        cy="50"
        r="4"
        fill="var(--led-red)"
        className="animate-led"
      />
      <g className="animate-unplugged">
        <path
          d="M-14 150C38 158 14 84 64 84"
          fill="none"
          stroke="url(#unplugged-cable)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <rect x="58" y="71" width="46" height="26" rx="8" fill="var(--tape)" />
        <rect x="104" y="76" width="7" height="16" fill="var(--led-amber)" />
        <path
          d="M111 79H140L148 84L140 89H111Z"
          fill="var(--ring)"
          stroke="var(--ring)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="129" y="78" width="3" height="12" fill="var(--panel)" />
      </g>
    </svg>
  );
}
