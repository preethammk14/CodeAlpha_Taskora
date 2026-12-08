import React, { useMemo } from 'react';
import { Calendar, CheckCircle2, Circle, Flame, Repeat, Timer } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { TaskItem } from '../types/taskora';
import { formatShortDate, isDueThisWeek, isDueToday, isTaskOverdue } from '../utils/date';
import { formatTrackedDuration } from '../utils/exportProject';
import { EmptyState } from './EmptyState';
import { PageHeader } from './PageHeader';
import { PriorityBadge } from './PriorityBadge';

export const MyTasksView: React.FC<{ onQuickCreateTask: () => void }> = ({ onQuickCreateTask }) => {
  const {
    allMyTasks,
    projects,
    loadingProjects,
    completionStreakDays,
    setActiveProjectId,
    setWorkspaceView,
    setSelectedTaskId,
    completeTaskByProject,
  } = useWorkspace();

  const grouped = useMemo(() => {
    const overdue: TaskItem[] = [];
    const today: TaskItem[] = [];
    const thisWeek: TaskItem[] = [];
    const later: TaskItem[] = [];

    allMyTasks.forEach((task) => {
      const isDone = task.status.toLowerCase() === 'done' || Boolean(task.completedAt);
      if (isDone) return;
      if (isTaskOverdue(task.dueDate, false)) {
        overdue.push(task);
      } else if (isDueToday(task.dueDate)) {
        today.push(task);
      } else if (isDueThisWeek(task.dueDate)) {
        thisWeek.push(task);
      } else {
        later.push(task);
      }
    });

    return [
      { key: 'overdue', title: 'Overdue', items: overdue, accent: 'text-[var(--color-danger)]' },
      { key: 'today', title: 'Today', items: today, accent: 'text-[var(--accent-text)]' },
      { key: 'week', title: 'This Week', items: thisWeek, accent: 'text-[var(--color-warning)]' },
      { key: 'later', title: 'Later', items: later, accent: 'text-[var(--text-secondary)]' },
    ];
  }, [allMyTasks]);

  const totalOpen = grouped.reduce((sum, g) => sum + g.items.length, 0);

  const openTaskInProject = (task: TaskItem) => {
    setActiveProjectId(task.projectId);
    setWorkspaceView('project');
    setSelectedTaskId(task.id);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="My Tasks"
        subtitle="Tasks assigned to or created by you, grouped by urgency and deadline."
        actions={
          <span className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--color-warning-bg)] border border-[var(--color-warning)]/30 text-xs font-semibold text-[var(--color-warning)]">
            <Flame className="w-3.5 h-3.5" />
            <span className="font-mono-num">{completionStreakDays}d streak</span>
          </span>
        }
      />

      {loadingProjects ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
          ))}
        </div>
      ) : totalOpen === 0 ? (
        <EmptyState
          variant="tasks"
          title="Your task queue is clear"
          description="Tasks assigned to you across your projects will appear here grouped by Today, This Week, Later, and Overdue."
          actionLabel="Create task"
          onAction={onQuickCreateTask}
        />
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.key} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className={`font-display text-sm font-semibold ${group.accent}`}>
                  {group.title}{' '}
                  <span className="font-mono-num text-xs text-[var(--text-muted)] ml-1">
                    {group.items.length}
                  </span>
                </h2>
              </div>

              {group.items.length === 0 ? (
                <div className="px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 text-xs text-[var(--text-muted)]">
                  Nothing in {group.title.toLowerCase()}.
                </div>
              ) : (
                <div className="rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {group.items.map((task) => {
                    const proj = projects.find((p) => p.id === task.projectId);
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[var(--bg-surface-2)] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => void completeTaskByProject(task.projectId, task.id)}
                            title={`Mark "${task.title}" complete`}
                            aria-label={`Mark ${task.title} complete`}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--color-success)] shrink-0"
                          >
                            {task.completedAt ? (
                              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openTaskInProject(task)}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate hover:text-[var(--accent-text)]">
                              {task.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
                              <span>{proj?.name || 'Project'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{task.status}</span>
                              {task.recurrence && task.recurrence !== 'none' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-text)]">
                                  <Repeat className="w-3 h-3" />
                                  {task.recurrence}
                                </span>
                              )}
                              {Boolean(task.trackedSeconds && task.trackedSeconds > 0) && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-mono-num">
                                  <Timer className="w-3 h-3" />
                                  {formatTrackedDuration(task.trackedSeconds || 0)}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                          <PriorityBadge priority={task.priority} />
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-mono-num ${
                                group.key === 'overdue'
                                  ? 'text-[var(--color-danger)] font-semibold'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              {formatShortDate(task.dueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
