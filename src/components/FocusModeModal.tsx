import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Pause,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PriorityBadge } from './PriorityBadge';

export const FocusModeModal: React.FC = () => {
  const { focusTaskId, setFocusTaskId, tasks, columns, updateTask, canEditTasks } = useWorkspace();
  const task = focusTaskId ? tasks.find((t) => t.id === focusTaskId) || null : null;

  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!focusTaskId) {
      setRunning(false);
      setMode('focus');
      setSecondsLeft(25 * 60);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFocusTaskId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusTaskId, setFocusTaskId]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const nextMode = mode === 'focus' ? 'break' : 'focus';
          setMode(nextMode);
          return nextMode === 'focus' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  if (!task) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = mode === 'focus' ? 25 * 60 : 5 * 60;
  const pct = Math.round(((totalSec - secondsLeft) / totalSec) * 100);

  const doneCol = columns.find((c) => c.isDoneColumn);

  const handleToggleSubtask = async (subId: string) => {
    if (!canEditTasks) return;
    const nextSubs = task.subtasks.map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    await updateTask(task.id, { subtasks: nextSubs });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Focus Mode: ${task.title}`}
      className="no-print fixed inset-0 z-50 bg-[var(--focus-backdrop)] backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-6 sm:p-8 shadow-[var(--shadow-elevated)] space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[var(--accent-text)]">Focus Mode</span>
            <PriorityBadge priority={task.priority} />
          </div>
          <button
            type="button"
            onClick={() => setFocusTaskId(null)}
            title="Exit Focus Mode"
            aria-label="Exit Focus Mode"
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-snug">
            {task.title}
          </h2>
          {task.description && (
            <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">{task.description}</p>
          )}
        </div>

        <div className="p-6 rounded-2xl bg-[var(--bg-base)] border border-[var(--border-hairline)] flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode('focus');
                  setSecondsLeft(25 * 60);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  mode === 'focus'
                    ? 'accent-gradient-bg text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Focus (25m)
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode('break');
                  setSecondsLeft(5 * 60);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  mode === 'break'
                    ? 'accent-gradient-bg text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Break (5m)
              </button>
            </div>
            <p className="font-mono-num text-5xl font-bold text-[var(--text-primary)] tracking-tight pt-2">
              {mins}:{secs}
            </p>
            <p className="text-xs text-[var(--text-muted)]">{pct}% of current session elapsed</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Start timer'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(mode === 'focus' ? 25 * 60 : 5 * 60);
              }}
              title="Reset timer"
              aria-label="Reset timer"
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {task.subtasks.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">Checklist</p>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {task.subtasks.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={!canEditTasks}
                  onClick={() => void handleToggleSubtask(s.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-left text-sm text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  {s.completed ? (
                    <CheckSquare className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span className={s.completed ? 'line-through text-[var(--text-muted)]' : ''}>{s.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setFocusTaskId(null)}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Back to board
          </button>
          {doneCol && task.columnId !== doneCol.id && canEditTasks && (
            <button
              type="button"
              onClick={async () => {
                await updateTask(
                  task.id,
                  { columnId: doneCol.id, status: doneCol.title },
                  `Moved task to ${doneCol.title}`
                );
                setFocusTaskId(null);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--color-success)] text-white hover:opacity-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete task</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
