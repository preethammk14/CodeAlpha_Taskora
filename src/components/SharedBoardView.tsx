import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckSquare, ExternalLink, Lock, Moon, Printer, Search, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { buildSampleWorkspace } from '../data/sampleWorkspace';
import { getSharedBoardSnapshot } from '../services/firestoreService';
import type { SharedBoardSnapshot } from '../types/taskora';
import { formatShortDate, isTaskOverdue } from '../utils/date';
import { triggerProjectPdfPrint } from '../utils/exportProject';
import { PriorityBadge } from './PriorityBadge';
import { TaskoraLogo } from './TaskoraLogo';

interface SharedBoardViewProps {
  shareToken: string;
}

export const SharedBoardView: React.FC<SharedBoardViewProps> = ({ shareToken }) => {
  const { resolvedTheme, setThemeMode } = useTheme();
  const [snapshot, setSnapshot] = useState<SharedBoardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    if (shareToken === 'sample-demo') {
      const sample = buildSampleWorkspace();
      setSnapshot({
        token: 'sample-demo',
        projectId: sample.project.id,
        projectName: sample.project.name,
        projectDescription: sample.project.description,
        projectColor: sample.project.color,
        enabled: true,
        createdBy: sample.project.ownerId,
        columns: sample.columns.map((c) => ({
          id: c.id,
          title: c.title,
          order: c.order,
          wipLimit: c.wipLimit,
          isDoneColumn: c.isDoneColumn,
        })),
        tasks: sample.tasks.map((t) => ({
          id: t.id,
          columnId: t.columnId,
          status: t.status,
          title: t.title,
          priority: t.priority,
          dueDate: t.dueDate,
          labels: t.labels,
          coverColor: t.coverColor,
          subtaskDone: t.subtasks.filter((s) => s.completed).length,
          subtaskTotal: t.subtasks.length,
          assigneeNames: t.assignees
            .map((uid) => sample.project.memberProfiles[uid]?.displayName || 'Teammate')
            .slice(0, 5),
        })),
      });
      setLoading(false);
      return;
    }

    void (async () => {
      const data = await getSharedBoardSnapshot(shareToken);
      if (!active) return;
      if (!data) {
        setNotFound(true);
      } else {
        setSnapshot(data);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [shareToken]);

  const filteredTasks = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    if (!q) return snapshot.tasks;
    return snapshot.tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.labels.some((l) => l.toLowerCase().includes(q)) ||
        t.assigneeNames.some((n) => n.toLowerCase().includes(q))
    );
  }, [snapshot, search]);

  const exitShareMode = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('share');
    window.location.href = url.toString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--accent-indigo)] border-t-transparent animate-spin" />
          <p className="text-sm text-[var(--text-secondary)]">Loading shared board...</p>
        </div>
      </div>
    );
  }

  if (notFound || !snapshot) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-warning-bg)] text-[var(--color-warning)] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Shared board unavailable
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            This read-only link has expired, been disabled by a project admin, or does not exist.
          </p>
          <button
            type="button"
            onClick={exitShareMode}
            className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
          >
            Open Taskora Workspace
          </button>
        </div>
      </div>
    );
  }

  const orderedCols = [...snapshot.columns].sort((a, b) => a.order - b.order);

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col">
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-hairline)] px-4 sm:px-6 py-3 no-print">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TaskoraLogo size={28} showWordmark={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: snapshot.projectColor }}
                />
                <h1 className="font-display text-base sm:text-lg font-bold truncate">
                  {snapshot.projectName}
                </h1>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  Read-only
                </span>
              </div>
              {snapshot.projectDescription && (
                <p className="text-xs text-[var(--text-muted)] truncate max-w-xl">
                  {snapshot.projectDescription}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter cards..."
                className="min-h-[38px] w-48 pl-8 pr-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={triggerProjectPdfPrint}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle color theme"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={exitShareMode}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white accent-gradient-bg"
            >
              <span>Open App</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6">
        <div className="print-only mb-4">
          <h1 className="font-display text-2xl font-bold">{snapshot.projectName}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{snapshot.projectDescription}</p>
        </div>

        <div className="board-scroll flex items-start gap-4 overflow-x-auto pb-4">
          {orderedCols.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.columnId === col.id);
            return (
              <section
                key={col.id}
                className="w-[290px] sm:w-[310px] shrink-0 rounded-[var(--radius-lg)] bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex flex-col"
              >
                <div className="flex items-center justify-between px-3.5 py-3 border-b border-[var(--border-hairline)]">
                  <h2 className="font-display text-sm font-semibold truncate">{col.title}</h2>
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    {colTasks.length}
                    {col.wipLimit ? `/${col.wipLimit}` : ''}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] px-2 py-4 text-center">No tasks</p>
                  ) : (
                    colTasks.map((task) => {
                      const overdue = isTaskOverdue(task.dueDate, col.isDoneColumn);
                      return (
                        <article
                          key={task.id}
                          className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] overflow-hidden"
                        >
                          {task.coverColor && (
                            <div className="h-1.5 w-full" style={{ backgroundColor: task.coverColor }} />
                          )}
                          <div className="p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <PriorityBadge priority={task.priority} />
                              {task.labels.length > 0 && (
                                <span className="text-[11px] text-[var(--text-muted)] truncate">
                                  {task.labels.slice(0, 2).join(' · ')}
                                </span>
                              )}
                            </div>

                            <h3 className="text-sm font-semibold leading-snug">{task.title}</h3>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)] text-xs font-mono-num text-[var(--text-muted)]">
                              <div className="flex items-center gap-2.5">
                                {task.dueDate && (
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      overdue ? 'text-[var(--color-danger)] font-semibold' : ''
                                    }`}
                                  >
                                    <Calendar className="w-3 h-3" />
                                    {formatShortDate(task.dueDate)}
                                  </span>
                                )}
                                {task.subtaskTotal > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <CheckSquare className="w-3 h-3" />
                                    {task.subtaskDone}/{task.subtaskTotal}
                                  </span>
                                )}
                              </div>
                              {task.assigneeNames.length > 0 && (
                                <span className="text-[11px] font-sans truncate max-w-[110px]">
                                  {task.assigneeNames.join(', ')}
                                </span>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
};
