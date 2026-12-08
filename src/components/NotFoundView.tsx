import React from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { TaskoraLogo } from './TaskoraLogo';

export const NotFoundView: React.FC = () => {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-8 text-center space-y-5">
        <div className="flex justify-center">
          <TaskoraLogo size={36} />
        </div>
        <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
            404 · Page not found
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            We couldn’t find that workspace route
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            The link may be mistyped or outdated. Return to your workspace to keep building.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            window.location.href = '/';
          }}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Taskora</span>
        </button>
      </div>
    </div>
  );
};
