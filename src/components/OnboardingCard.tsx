import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, FolderPlus, PlusSquare, Sparkles, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';

interface OnboardingCardProps {
  onCreateProject: () => void;
  onInviteTeammate: () => void;
  onCreateTask: () => void;
}

export const OnboardingCard: React.FC<OnboardingCardProps> = ({
  onCreateProject,
  onInviteTeammate,
  onCreateTask,
}) => {
  const { user } = useAuth();
  const { projects, tasks } = useWorkspace();
  const storageKey = `taskora_onboarding_dismissed_${user?.uid || 'guest'}`;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(storageKey) === 'true');
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const liveProjects = projects.filter((p) => !p.isSample);
  const step1Done = liveProjects.length > 0;
  const step2Done = liveProjects.some((p) => p.memberIds.length > 1) || projects.some((p) => !p.isSample && p.memberIds.length > 1);
  const step3Done = liveProjects.length > 0 && tasks.some((t) => !t.projectId.startsWith('sample_'));

  const completedCount = [step1Done, step2Done, step3Done].filter(Boolean).length;
  const allComplete = completedCount === 3;

  if (dismissed || allComplete) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // Ignore storage error
    }
  };

  const steps = [
    {
      id: 'project',
      title: 'Create your first project',
      desc: 'Set up your custom board columns and target deadline.',
      done: step1Done,
      cta: 'New project',
      Icon: FolderPlus,
      onClick: onCreateProject,
    },
    {
      id: 'invite',
      title: 'Invite a teammate',
      desc: 'Share an invite link or assign roles in Team & Settings.',
      done: step2Done,
      cta: 'Invite member',
      Icon: UserPlus,
      onClick: onInviteTeammate,
    },
    {
      id: 'task',
      title: 'Add your first task',
      desc: 'Create a task with subtasks, priority, and a due date.',
      done: step3Done,
      cta: 'New task',
      Icon: PlusSquare,
      onClick: onCreateTask,
    },
  ];

  return (
    <section
      aria-label="Workspace onboarding checklist"
      className="rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl accent-gradient-bg text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Welcome to Taskora — Quick Start ({completedCount}/3)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Complete these three steps to launch your live team workspace, or skip anytime.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
        >
          <X className="w-3.5 h-3.5" />
          <span>Skip</span>
        </button>
      </div>

      <div className="h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
        <div
          className="h-full rounded-full accent-gradient-bg transition-all duration-300"
          style={{ width: `${Math.round((completedCount / 3) * 100)}%` }}
        />
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        {steps.map((step) => {
          const Icon = step.Icon;
          return (
            <div
              key={step.id}
              className="p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] mt-0.5 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold ${
                      step.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{step.desc}</p>
                </div>
              </div>

              {!step.done && (
                <button
                  type="button"
                  onClick={step.onClick}
                  className="inline-flex items-center justify-center gap-1.5 w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>{step.cta}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
