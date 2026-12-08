import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Command,
  Kanban,
  Sparkles,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ProductTourModalProps {
  open: boolean;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: 'Welcome to Taskora',
    description:
      'Switch effortlessly between Kanban Board, List, Calendar, and Timeline views. Your sample project is pre-loaded so you can explore without touching live data.',
    Icon: Kanban,
    highlight: 'Board · List · Calendar · Timeline',
  },
  {
    title: 'Smart Add with AI',
    description:
      'Type natural language like "Design landing page, assign Maya, high priority, due Friday" in the Smart Add bar to turn plain text into a structured card.',
    Icon: Sparkles,
    highlight: 'Plain English → Structured Task',
  },
  {
    title: 'Timers, Dependencies & Recurring Tasks',
    description:
      'Track time live on any task card, mark "Blocked by" dependencies, set daily/weekly/monthly recurrences, and earn a daily completion streak.',
    Icon: Timer,
    highlight: 'Built-in Focus & Productivity',
  },
  {
    title: 'Live Team Collaboration',
    description:
      'Invite teammates with role permissions and expiring links, @mention people in comments, see who is online, and share read-only boards.',
    Icon: Users,
    highlight: 'Real-time Presence & Roles',
  },
  {
    title: 'Command Palette & Keyboard Speed',
    description:
      'Press Cmd/Ctrl + K anytime to jump across projects, toggle assignee swimlanes, export CSV/PDF reports, or open Daily Standup.',
    Icon: Command,
    highlight: 'Shortcut: Cmd / Ctrl + K',
  },
];

export const ProductTourModal: React.FC<ProductTourModalProps> = ({ open, onClose }) => {
  const { user } = useAuth();
  const [step, setStep] = useState(0);

  const markTourSeen = () => {
    if (user?.uid) {
      try {
        localStorage.setItem(`taskora_tour_seen_${user.uid}`, '1');
      } catch {
        // Ignore storage errors
      }
    }
    setStep(0);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        markTourSeen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const current = TOUR_STEPS[step];
  const StepIcon = current.Icon;
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Taskora product tour"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[var(--overlay-backdrop)] backdrop-blur-xs"
      onClick={markTourSeen}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] overflow-hidden"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-2xl accent-gradient-bg flex items-center justify-center text-white shadow-[var(--shadow-card)]">
              <StepIcon className="w-5 h-5" />
            </div>
            <button
              type="button"
              onClick={markTourSeen}
              aria-label="Skip product tour"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)]">
              {current.highlight}
            </span>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              {current.title}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {current.description}
            </p>
          </div>

          {/* Step dots */}
          <div className="flex items-center gap-1.5 pt-1">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Go to step ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step
                    ? 'w-7 accent-gradient-bg'
                    : 'w-2 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-base)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={markTourSeen}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) markTourSeen();
                else setStep((s) => s + 1);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white accent-gradient-bg hover:opacity-95"
            >
              <span>{isLast ? 'Get started' : 'Next'}</span>
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
