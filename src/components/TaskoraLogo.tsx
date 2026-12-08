import React from 'react';

export const TaskoraLogo: React.FC<{ size?: number; showWordmark?: boolean }> = ({
  size = 32,
  showWordmark = true,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <defs>
          <linearGradient id="taskoraMarkGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="52%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#taskoraMarkGrad)" />
        <rect x="14" y="16" width="9" height="32" rx="3.5" fill="rgba(255,255,255,0.28)" />
        <rect x="27.5" y="16" width="9" height="22" rx="3.5" fill="rgba(255,255,255,0.45)" />
        <path
          d="M17.5 34.5L27 44L49 20.5"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
          Taskora
        </span>
      )}
    </div>
  );
};
