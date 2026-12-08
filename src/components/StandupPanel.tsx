import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Clock, Copy, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { isDueToday, isTaskOverdue } from '../utils/date';
import { Avatar } from './Avatar';

export const StandupPanel: React.FC = () => {
  const { activeProject, standupOpen, setStandupOpen, tasks, columns, setSelectedTaskId } =
    useWorkspace();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!standupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setStandupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [standupOpen, setStandupOpen]);

  const doneColIds = useMemo(
    () => new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id)),
    [columns]
  );

  const memberSummaries = useMemo(() => {
    if (!activeProject) return [];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayIso = yesterdayDate.toISOString().slice(0, 10);
    const todayIso = new Date().toISOString().slice(0, 10);

    return Object.values(activeProject.memberProfiles).map((member) => {
      const memberTasks = tasks.filter((t) => t.assignees.includes(member.uid));
      const completedYesterday = memberTasks.filter(
        (t) =>
          doneColIds.has(t.columnId) &&
          (t.completedAt === yesterdayIso || t.completedAt === todayIso)
      );
      const doingToday = memberTasks.filter(
        (t) =>
          !doneColIds.has(t.columnId) &&
          (t.status.toLowerCase().includes('progress') ||
            t.status.toLowerCase().includes('review') ||
            isDueToday(t.dueDate))
      );
      const blocked = memberTasks.filter(
        (t) =>
          !doneColIds.has(t.columnId) &&
          (isTaskOverdue(t.dueDate, false) ||
            t.priority === 'Urgent' ||
            t.labels.some((l) => l.toLowerCase().includes('block') || l.toLowerCase() === 'bug'))
      );
      return { member, completedYesterday, doingToday, blocked };
    });
  }, [activeProject, tasks, doneColIds]);

  if (!standupOpen || !activeProject) return null;

  const copyMarkdown = async () => {
    const lines: string[] = [`# Daily Standup — ${activeProject.name}`, ''];
    memberSummaries.forEach((s) => {
      lines.push(`## ${s.member.displayName}`);
      lines.push(
        `- Yesterday: ${
          s.completedYesterday.length ? s.completedYesterday.map((t) => t.title).join('; ') : 'No completions logged'
        }`
      );
      lines.push(
        `- Today: ${s.doingToday.length ? s.doingToday.map((t) => t.title).join('; ') : 'Picking up next sprint item'}`
      );
      lines.push(
        `- Blockers: ${s.blocked.length ? s.blocked.map((t) => t.title).join('; ') : 'None'}`
      );
      lines.push('');
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      pushToast({ type: 'success', title: 'Standup summary copied as Markdown' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ type: 'warning', title: 'Unable to access clipboard' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily Standup Summary"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] backdrop-blur-xs p-4"
      onClick={() => setStandupOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Daily Standup · {activeProject.name}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Auto-summarized from completed tasks, active sprint work, and overdue/urgent blockers.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-success)]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStandupOpen(false)}
              aria-label="Close Daily Standup"
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {memberSummaries.map(({ member, completedYesterday, doingToday, blocked }) => (
            <div
              key={member.uid}
              className="p-4 rounded-2xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-3"
            >
              <div className="flex items-center gap-3">
                <Avatar name={member.displayName} src={member.photoURL} size="sm" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{member.displayName}</p>
                  <p className="text-xs text-[var(--text-muted)]">{member.role}</p>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-success)]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Completed recently ({completedYesterday.length})</span>
                  </p>
                  {completedYesterday.length === 0 ? (
                    <p className="text-[var(--text-muted)]">No completed tasks logged yesterday.</p>
                  ) : (
                    completedYesterday.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTaskId(t.id);
                          setStandupOpen(false);
                        }}
                        className="block text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] truncate w-full"
                      >
                        · {t.title}
                      </button>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-text)]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Working on today ({doingToday.length})</span>
                  </p>
                  {doingToday.length === 0 ? (
                    <p className="text-[var(--text-muted)]">No active tasks in progress.</p>
                  ) : (
                    doingToday.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTaskId(t.id);
                          setStandupOpen(false);
                        }}
                        className="block text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] truncate w-full"
                      >
                        · {t.title}
                      </button>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-danger)]">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Blockers / Urgent ({blocked.length})</span>
                  </p>
                  {blocked.length === 0 ? (
                    <p className="text-[var(--text-muted)]">Clear — no blockers.</p>
                  ) : (
                    blocked.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTaskId(t.id);
                          setStandupOpen(false);
                        }}
                        className="block text-left text-[var(--color-danger)] hover:underline truncate w-full"
                      >
                        · {t.title}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
