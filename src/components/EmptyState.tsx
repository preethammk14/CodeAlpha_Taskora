import React from 'react';

interface EmptyStateProps {
  variant: 'projects' | 'tasks' | 'notifications' | 'comments';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  variant,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50">
      <svg
        width="96"
        height="72"
        viewBox="0 0 96 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="mb-4 opacity-90"
      >
        <rect x="10" y="12" width="76" height="48" rx="12" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
        {variant === 'projects' && (
          <>
            <rect x="20" y="22" width="24" height="28" rx="6" fill="#6366F1" fillOpacity="0.18" stroke="#6366F1" strokeOpacity="0.6" />
            <rect x="52" y="22" width="24" height="18" rx="6" fill="#8B5CF6" fillOpacity="0.18" stroke="#8B5CF6" strokeOpacity="0.6" />
          </>
        )}
        {variant === 'tasks' && (
          <>
            <rect x="20" y="22" width="56" height="10" rx="4" fill="#6366F1" fillOpacity="0.2" />
            <rect x="20" y="38" width="40" height="10" rx="4" fill="#EC4899" fillOpacity="0.2" />
            <path d="M64 43L67 46L74 39" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {variant === 'notifications' && (
          <>
            <path
              d="M48 20C41.5 20 37 24.5 37 31V39L33 44H63L59 39V31C59 24.5 54.5 20 48 20Z"
              fill="#8B5CF6"
              fillOpacity="0.2"
              stroke="#8B5CF6"
              strokeWidth="1.75"
            />
            <circle cx="48" cy="48" r="3" fill="#EC4899" />
          </>
        )}
        {variant === 'comments' && (
          <>
            <rect x="22" y="22" width="52" height="24" rx="8" fill="#6366F1" fillOpacity="0.16" stroke="#6366F1" strokeOpacity="0.55" />
            <line x1="30" y1="31" x2="62" y2="31" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="38" x2="50" y2="38" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-sm mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-white accent-gradient-bg hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
