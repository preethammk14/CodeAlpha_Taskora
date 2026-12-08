import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  Bookmark,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Filter,
  GanttChartSquare,
  Kanban,
  Link2,
  List as ListIcon,
  Loader2,
  Printer,
  RefreshCw,
  Rows3,
  Settings,
  Share2,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { ProjectViewMode, TaskPriority } from '../types/taskora';
import {
  formatRelativeTime,
  formatShortDate,
  isDueThisWeek,
  isDueToday,
  isTaskOverdue,
} from '../utils/date';
import { exportProjectToCsv, triggerProjectPdfPrint } from '../utils/exportProject';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { KanbanBoard } from './KanbanBoard';
import { PageHeader } from './PageHeader';
import { PriorityBadge } from './PriorityBadge';
import { ProjectModal } from './ProjectModal';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const VIEW_LABELS: Record<ProjectViewMode, string> = {
  board: 'Board',
  list: 'List',
  calendar: 'Calendar',
  timeline: 'Timeline',
};

export const ProjectViews: React.FC<{ onQuickCreateTask: () => void }> = ({ onQuickCreateTask }) => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const {
    activeProject,
    columns,
    tasks,
    activity,
    setWorkspaceView,
    projectViewMode,
    setProjectViewMode,
    filters,
    setFilters,
    resetFilters,
    savedViews,
    saveFilterView,
    deleteFilterView,
    applyFilterView,
    swimlanesByAssignee,
    setSwimlanesByAssignee,
    presenceViewers,
    starredProjectIds,
    toggleStarProject,
    setSelectedTaskId,
    setStandupOpen,
    loadingBoard,
    boardError,
    retrySync,
    canEditTasks,
    canManageProject,
    bulkMoveTasks,
    bulkUpdatePriority,
    bulkAssignMember,
    bulkDeleteTasks,
    enableShareBoard,
    disableShareBoard,
    smartAddTask,
  } = useWorkspace();

  const [projectModalState, setProjectModalState] = useState<{
    open: boolean;
    tab: 'details' | 'members' | 'roles';
  }>({
    open: false,
    tab: 'details',
  });
  const [sortBy, setSortBy] = useState<'title' | 'status' | 'priority' | 'dueDate'>('priority');
  const [sortAsc, setSortAsc] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Smart Add state
  const [smartPrompt, setSmartPrompt] = useState('');
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartError, setSmartError] = useState<string | null>(null);

  // Bulk select state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  // Saved views UI
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [viewNameDraft, setViewNameDraft] = useState('');

  // Share popover state
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const doneColIds = useMemo(
    () => new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id)),
    [columns]
  );

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.labels.forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hitTitle = t.title.toLowerCase().includes(q);
        const hitDesc = t.description.toLowerCase().includes(q);
        const hitLabel = t.labels.some((l) => l.toLowerCase().includes(q));
        if (!hitTitle && !hitDesc && !hitLabel) return false;
      }
      if (filters.assignee !== 'all' && !t.assignees.includes(filters.assignee)) return false;
      if (filters.priority !== 'all' && t.priority !== filters.priority) return false;
      if (filters.label !== 'all' && !t.labels.includes(filters.label)) return false;
      if (filters.status !== 'all' && t.columnId !== filters.status) return false;
      if (filters.dueFilter === 'overdue' && !isTaskOverdue(t.dueDate, doneColIds.has(t.columnId))) {
        return false;
      }
      if (filters.dueFilter === 'today' && !isDueToday(t.dueDate)) return false;
      if (filters.dueFilter === 'week' && !isDueThisWeek(t.dueDate)) return false;
      return true;
    });
  }, [tasks, filters, doneColIds]);

  const sortedTasks = useMemo(() => {
    const copy = [...filteredTasks];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
      if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      if (sortBy === 'priority') cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (sortBy === 'dueDate') cmp = (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [filteredTasks, sortBy, sortAsc]);

  if (!activeProject) {
    return (
      <EmptyState
        variant="projects"
        title="No project selected"
        description="Create a project or choose one from the sidebar to view tasks and timelines."
        actionLabel="Create Task"
        onAction={onQuickCreateTask}
      />
    );
  }

  const isStarred = starredProjectIds.includes(activeProject.id);
  const membersList = Object.values(activeProject.memberProfiles);
  const latestActivity = activity[0] || null;

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortAsc((v) => !v);
    else {
      setSortBy(col);
      setSortAsc(true);
    }
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.assignee !== 'all' ||
      filters.priority !== 'all' ||
      filters.label !== 'all' ||
      filters.dueFilter !== 'all'
  );

  const toggleSelectTask = (taskId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  const handleSmartAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smartPrompt.trim() || smartBusy || !canEditTasks) return;
    setSmartBusy(true);
    setSmartError(null);
    try {
      const ok = await smartAddTask(smartPrompt.trim());
      if (ok) {
        setSmartPrompt('');
      }
    } catch (err) {
      setSmartError(err instanceof Error ? err.message : 'Smart Add failed.');
    } finally {
      setSmartBusy(false);
    }
  };

  const handlePublishShare = async () => {
    setShareBusy(true);
    try {
      const url = await enableShareBoard();
      if (url) setShareUrl(url);
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyShareUrl = async () => {
    const target =
      shareUrl ||
      (activeProject.shareToken
        ? `${window.location.origin}/?share=${
            activeProject.isSample ? 'sample-demo' : activeProject.shareToken
          }`
        : null);
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setShareCopied(true);
      pushToast({ type: 'success', title: 'Read-only board link copied' });
      window.setTimeout(() => setShareCopied(false), 2000);
    } catch {
      pushToast({ type: 'warning', title: 'Copy link manually from the field' });
    }
  };

  const activeShareLink =
    shareUrl ||
    (activeProject.shareToken
      ? `${window.location.origin}/?share=${
          activeProject.isSample ? 'sample-demo' : activeProject.shareToken
        }`
      : null);

  // Calendar grid helper
  const renderCalendar = () => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, iso: `empty-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    const todayIso = new Date().toISOString().slice(0, 10);

    return (
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
            {calMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCalMonth(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="p-2 rounded-xl border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCalMonth(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="p-2 rounded-xl border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-base)]/70">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2 text-center text-xs font-medium text-[var(--text-muted)]">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-hairline)]">
          {cells.map((cell) => {
            const dayTasks = cell.day ? filteredTasks.filter((t) => t.dueDate === cell.iso) : [];
            const isToday = cell.iso === todayIso;
            return (
              <div
                key={cell.iso}
                className={`min-h-[106px] p-2 ${
                  cell.day ? 'bg-[var(--bg-surface)]' : 'bg-[var(--bg-base)]/50'
                }`}
              >
                {cell.day && (
                  <>
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-xs font-mono-num px-1.5 py-0.5 rounded-md ${
                          isToday
                            ? 'accent-gradient-bg text-white font-semibold'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {cell.day}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayTasks.slice(0, 3).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="w-full text-left px-2 py-1 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-indigo)] border border-transparent text-[11px] font-medium text-[var(--text-primary)] truncate block"
                        >
                          {t.title}
                        </button>
                      ))}
                      {dayTasks.length > 3 && (
                        <span className="block text-[10px] text-[var(--text-muted)] px-1">
                          +{dayTasks.length - 3} more
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Timeline / Gantt-lite (21-day window)
  const renderTimeline = () => {
    const startWindow = new Date();
    startWindow.setDate(startWindow.getDate() - 5);
    startWindow.setHours(0, 0, 0, 0);
    const totalDays = 21;
    const days = Array.from({ length: totalDays }, (_, i) => {
      const d = new Date(startWindow);
      d.setDate(startWindow.getDate() + i);
      return d;
    });

    const dayMs = 24 * 60 * 60 * 1000;
    const scheduled = sortedTasks.filter((t) => t.startDate || t.dueDate);

    return (
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] overflow-x-auto">
        <div className="min-w-[820px]">
          <div className="grid grid-cols-[240px_1fr] border-b border-[var(--border-hairline)] bg-[var(--bg-base)]/70">
            <div className="px-4 py-3 text-xs font-semibold text-[var(--text-secondary)]">Task</div>
            <div className="grid grid-cols-21 divide-x divide-[var(--border-hairline)]">
              {days.map((d, idx) => {
                const isToday = d.toDateString() === new Date().toDateString();
                return (
                  <div
                    key={idx}
                    className={`py-2 text-center text-[10px] font-mono-num ${
                      isToday ? 'text-[var(--accent-pink)] font-bold bg-[var(--accent-pink)]/10' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {d.getDate()}
                  </div>
                );
              })}
            </div>
          </div>

          {scheduled.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
              Add start or due dates to tasks to plot them on the project timeline.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {scheduled.map((task) => {
                const sDate = new Date(task.startDate || task.dueDate!);
                const eDate = new Date(task.dueDate || task.startDate!);
                const startOffset = Math.max(
                  0,
                  Math.min(totalDays - 1, Math.floor((sDate.getTime() - startWindow.getTime()) / dayMs))
                );
                const endOffset = Math.max(
                  startOffset + 1,
                  Math.min(totalDays, Math.ceil((eDate.getTime() - startWindow.getTime()) / dayMs) + 1)
                );
                const leftPct = (startOffset / totalDays) * 100;
                const widthPct = Math.max(4.5, ((endOffset - startOffset) / totalDays) * 100);
                const isDone = doneColIds.has(task.columnId);

                return (
                  <div key={task.id} className="grid grid-cols-[240px_1fr] items-center hover:bg-[var(--bg-surface-elevated)]/40">
                    <button
                      type="button"
                      onClick={() => setSelectedTaskId(task.id)}
                      className="px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)] truncate hover:text-[var(--accent-text)]"
                    >
                      {task.title}
                    </button>
                    <div className="relative h-10 px-1 flex items-center">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute h-6 rounded-lg px-2 text-[11px] font-medium text-white truncate flex items-center transition-opacity hover:opacity-90 ${
                          isDone ? 'bg-[var(--color-success)]' : 'accent-gradient-bg'
                        }`}
                      >
                        {task.status}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <PageHeader
          breadcrumbs={[
            { label: 'Projects', onClick: () => setWorkspaceView('dashboard') },
            { label: activeProject.name },
            { label: VIEW_LABELS[projectViewMode] },
          ]}
          title={activeProject.name}
          subtitle={activeProject.description || undefined}
          badge={
            <div className="flex items-center gap-2">
              {activeProject.isSample && (
                <span className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  Sample
                </span>
              )}
              <button
                type="button"
                onClick={() => void toggleStarProject(activeProject.id)}
                title={isStarred ? 'Remove from favorites' : 'Favorite project'}
                aria-label={isStarred ? 'Unstar project' : 'Star project'}
                className={`p-1.5 rounded-lg transition-colors ${
                  isStarred ? 'text-[var(--color-warning)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Star className="w-4 h-4" fill={isStarred ? 'currentColor' : 'none'} />
              </button>
            </div>
          }
          actions={
            <>
              {/* Live Online Avatar Stack */}
              <div className="flex items-center gap-2 pr-1" title="Active board teammates">
                <div className="flex -space-x-2">
                  {(presenceViewers.length > 0 ? presenceViewers : membersList).slice(0, 4).map((m) => (
                    <div key={m.uid} className="relative">
                      <Avatar
                        name={m.displayName}
                        src={m.photoURL}
                        size="xs"
                        className="ring-2 ring-[var(--bg-base)]"
                      />
                      {presenceViewers.some((p) => p.uid === m.uid) && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--bg-base)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  ))}
                </div>
                {presenceViewers.length > 0 && (
                  <span className="text-xs text-[var(--text-muted)] font-mono-num">
                    {presenceViewers.length} online
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setProjectModalState({ open: true, tab: 'members' })}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--accent-indigo)]/40 bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-text)] hover:opacity-90 whitespace-nowrap transition-opacity"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite</span>
              </button>

              <button
                type="button"
                onClick={() => setStandupOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Standup</span>
              </button>

              {canManageProject && (
                <button
                  type="button"
                  onClick={() => setShareOpen((v) => !v)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>Share</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  exportProjectToCsv({
                    projectName: activeProject.name,
                    tasks: filteredTasks,
                    columns,
                    memberProfiles: activeProject.memberProfiles,
                  })
                }
                title="Export tasks as CSV"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CSV</span>
              </button>

              <button
                type="button"
                onClick={triggerProjectPdfPrint}
                title="Print or save PDF report"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setProjectModalState({ open: true, tab: 'details' })}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            </>
          }
        />

        {/* Read-only Board Share Panel */}
        {shareOpen && canManageProject && (
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Public Read-Only Board Link
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Anyone with this link can inspect a sanitized read-only snapshot of columns and tasks without signing in.
              </p>
              {activeShareLink && (
                <div className="flex items-center gap-2 pt-1 max-w-xl">
                  <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs font-mono-num text-[var(--text-secondary)] overflow-hidden">
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                    <span className="truncate">{activeShareLink}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-primary)] shrink-0"
                  >
                    {shareCopied ? (
                      <Check className="w-3.5 h-3.5 text-[var(--color-success)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{shareCopied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={shareBusy}
                onClick={() => void handlePublishShare()}
                className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold text-white accent-gradient-bg disabled:opacity-60"
              >
                {shareBusy ? 'Publishing...' : activeShareLink ? 'Sync snapshot' : 'Publish link'}
              </button>
              {activeShareLink && (
                <button
                  type="button"
                  onClick={() => {
                    setShareUrl(null);
                    void disableShareBoard();
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                >
                  Disable
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Activity Ticker */}
        {latestActivity && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
              <span className="text-[var(--text-muted)] shrink-0">Live activity:</span>
              <button
                type="button"
                onClick={() => {
                  if (latestActivity.taskId) setSelectedTaskId(latestActivity.taskId);
                }}
                className="text-left text-[var(--text-primary)] truncate hover:text-[var(--accent-text)]"
              >
                <span className="font-semibold">{latestActivity.actorName}</span> · {latestActivity.action}{' '}
                {latestActivity.details ? `— ${latestActivity.details}` : ''}
              </button>
            </div>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)] shrink-0">
              {formatRelativeTime(latestActivity.createdAt)}
            </span>
          </div>
        )}

        {/* Recoverable Sync Error */}
        {boardError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/40 text-xs text-[var(--text-primary)]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--color-danger)] shrink-0" />
              <span>{boardError}</span>
            </div>
            <button
              type="button"
              onClick={retrySync}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] font-semibold text-[var(--text-primary)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* AI Smart Add Bar */}
        {canEditTasks && (
          <form
            onSubmit={handleSmartAddSubmit}
            className="p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-2"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Sparkles className="w-4 h-4 text-[var(--accent-text)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={smartPrompt}
                  maxLength={300}
                  onChange={(e) => {
                    setSmartPrompt(e.target.value);
                    if (smartError) setSmartError(null);
                  }}
                  placeholder='Smart Add with AI: e.g. "Design onboarding modal, assign Maya, high priority, due Friday"'
                  className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={smartBusy || !smartPrompt.trim()}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white accent-gradient-bg hover:opacity-95 disabled:opacity-55 whitespace-nowrap"
              >
                {smartBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{smartBusy ? 'Parsing...' : 'Smart Add'}</span>
              </button>
            </div>
            {smartError && (
              <p className="text-xs text-[var(--color-danger)] px-1">{smartError}</p>
            )}
          </form>
        )}

        {/* View Switcher & Filters */}
        <div className="space-y-3 p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-base)] w-fit">
                {(
                  [
                    { id: 'board', label: 'Board', Icon: Kanban },
                    { id: 'list', label: 'List', Icon: ListIcon },
                    { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
                    { id: 'timeline', label: 'Timeline', Icon: GanttChartSquare },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProjectViewMode(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      projectViewMode === id
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-semibold shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {projectViewMode === 'board' && (
                <button
                  type="button"
                  onClick={() => setSwimlanesByAssignee((v) => !v)}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    swimlanesByAssignee
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" />
                  <span>Swimlanes</span>
                </button>
              )}

              {canEditTasks && (projectViewMode === 'board' || projectViewMode === 'list') && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectionMode) clearSelection();
                    else setSelectionMode(true);
                  }}
                  className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    selectionMode
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>{selectionMode ? `Selected (${selectedIds.size})` : 'Select'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-[var(--text-muted)] hidden sm:block" />
              <select
                aria-label="Filter by assignee"
                value={filters.assignee}
                onChange={(e) => setFilters((prev) => ({ ...prev, assignee: e.target.value }))}
                className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="all">All assignees</option>
                {membersList.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by priority"
                value={filters.priority}
                onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}
                className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="all">All priorities</option>
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <select
                aria-label="Filter by label"
                value={filters.label}
                onChange={(e) => setFilters((prev) => ({ ...prev, label: e.target.value }))}
                className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="all">All labels</option>
                {allLabels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by due date"
                value={filters.dueFilter}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, dueFilter: e.target.value as typeof filters.dueFilter }))
                }
                className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="all">Any due date</option>
                <option value="overdue">Overdue</option>
                <option value="today">Due today</option>
                <option value="week">Due this week</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Quick Filters & Saved Filter Views */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1">Quick filters:</span>
              {user && (
                <button
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      assignee: prev.assignee === user.uid ? 'all' : user.uid,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    filters.assignee === user.uid
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  My tasks
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    priority: prev.priority === 'Urgent' ? 'all' : 'Urgent',
                  }))
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  filters.priority === 'Urgent'
                    ? 'border-[var(--color-danger)]/50 bg-[var(--color-danger-bg)] text-[var(--color-danger)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Urgent
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    dueFilter: prev.dueFilter === 'overdue' ? 'all' : 'overdue',
                  }))
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  filters.dueFilter === 'overdue'
                    ? 'border-[var(--color-danger)]/50 bg-[var(--color-danger-bg)] text-[var(--color-danger)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Overdue
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    dueFilter: prev.dueFilter === 'week' ? 'all' : 'week',
                  }))
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  filters.dueFilter === 'week'
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Due this week
              </button>

              {/* Saved Filter View chips */}
              {savedViews.map((v) => (
                <div
                  key={v.id}
                  className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-base)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => applyFilterView(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <Bookmark className="w-3 h-3 text-[var(--accent-text)]" />
                    <span>{v.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteFilterView(v.id)}
                    aria-label={`Delete saved view ${v.name}`}
                    className="px-1.5 py-1 text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {saveViewOpen ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (viewNameDraft.trim()) {
                      saveFilterView(viewNameDraft.trim());
                      setViewNameDraft('');
                      setSaveViewOpen(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={48}
                    value={viewNameDraft}
                    onChange={(e) => setViewNameDraft(e.target.value)}
                    placeholder="View name..."
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-base)] border border-[var(--accent-indigo)] text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white accent-gradient-bg"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveViewOpen(false)}
                    className="px-2 py-1 text-xs text-[var(--text-muted)]"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setSaveViewOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-base)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Bookmark className="w-3 h-3 text-[var(--accent-text)]" />
                  <span>Save view</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectionMode && selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-indigo)] shadow-[var(--shadow-elevated)]">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[var(--text-primary)] font-mono-num">
                {selectedIds.size} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(filteredTasks.map((t) => t.id)))}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                Select all ({filteredTasks.length})
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Bulk move to column"
                defaultValue=""
                onChange={(e) => {
                  const colId = e.target.value;
                  if (colId) {
                    void bulkMoveTasks(Array.from(selectedIds), colId);
                    e.target.value = '';
                  }
                }}
                className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="">Move to column...</option>
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <select
                aria-label="Bulk set priority"
                defaultValue=""
                onChange={(e) => {
                  const prio = e.target.value as TaskPriority | '';
                  if (prio) {
                    void bulkUpdatePriority(Array.from(selectedIds), prio);
                    e.target.value = '';
                  }
                }}
                className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="">Set priority...</option>
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <select
                aria-label="Bulk assign teammate"
                defaultValue=""
                onChange={(e) => {
                  const uid = e.target.value;
                  if (uid) {
                    void bulkAssignMember(Array.from(selectedIds), uid);
                    e.target.value = '';
                  }
                }}
                className="min-h-[34px] px-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              >
                <option value="">Assign to...</option>
                {membersList.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setBulkDeleteConfirm(true)}
                className="min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--color-danger)] bg-[var(--color-danger-bg)] hover:opacity-90"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}

        {/* View Content */}
        {loadingBoard ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
            ))}
          </div>
        ) : tasks.length === 0 && projectViewMode !== 'board' ? (
          <EmptyState
            variant="tasks"
            title="No tasks in this project yet"
            description="Create your first task to organize sprints, assign teammates, and track progress."
            actionLabel="Create first task"
            onAction={onQuickCreateTask}
          />
        ) : projectViewMode === 'board' ? (
          <KanbanBoard
            filteredTasks={filteredTasks}
            selectionMode={selectionMode}
            selectedTaskIds={selectedIds}
            onToggleSelect={toggleSelectTask}
          />
        ) : projectViewMode === 'list' ? (
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)]">
                  {selectionMode && <th className="pl-4 py-3 w-8" aria-label="Select" />}
                  {(
                    [
                      { key: 'title', label: 'Task' },
                      { key: 'status', label: 'Status' },
                      { key: 'priority', label: 'Priority' },
                      { key: 'dueDate', label: 'Due Date' },
                    ] as const
                  ).map((col) => (
                    <th key={col.key} className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <span>{col.label}</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3">Assignees</th>
                  <th className="px-4 py-3 text-right">Subtasks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                {sortedTasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueDate, doneColIds.has(task.columnId));
                  const doneSub = task.subtasks.filter((s) => s.completed).length;
                  const isSel = selectedIds.has(task.id);
                  return (
                    <tr
                      key={task.id}
                      onClick={() =>
                        selectionMode ? toggleSelectTask(task.id) : setSelectedTaskId(task.id)
                      }
                      className={`h-11 hover:bg-[var(--bg-surface-elevated)]/60 cursor-pointer transition-colors ${
                        isSel ? 'bg-[var(--accent-soft)]/50' : ''
                      }`}
                    >
                      {selectionMode && (
                        <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggleSelectTask(task.id)}
                            aria-label={`Select ${task.title}`}
                            className="w-4 h-4 accent-[var(--accent-indigo)]"
                          />
                        </td>
                      )}
                      <td className="px-4 py-2.5 font-medium text-[var(--text-primary)] max-w-xs truncate">
                        {task.title}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[var(--text-secondary)]">{task.status}</td>
                      <td className="px-4 py-2.5">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td
                        className={`px-4 py-2.5 text-xs font-mono-num ${
                          overdue ? 'text-[var(--color-danger)] font-semibold' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {task.dueDate ? formatShortDate(task.dueDate) : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex -space-x-1.5">
                          {task.assignees.slice(0, 3).map((uid) => {
                            const m = activeProject.memberProfiles[uid];
                            return <Avatar key={uid} name={m?.displayName || 'M'} src={m?.photoURL} size="xs" />;
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs font-mono-num text-[var(--text-muted)]">
                        {task.subtasks.length ? `${doneSub}/${task.subtasks.length}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {sortedTasks.length === 0 && (
              <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
                No tasks match your active filters.
              </div>
            )}
          </div>
        ) : projectViewMode === 'calendar' ? (
          renderCalendar()
        ) : (
          renderTimeline()
        )}
      </div>

      {/* Print-Only Structured Project Report for PDF Export */}
      <section className="print-only space-y-4">
        <div className="border-b border-gray-300 pb-3">
          <h1 className="font-display text-2xl font-bold">{activeProject.name} — Project Report</h1>
          <p className="text-xs text-gray-600 mt-1">
            Generated {new Date().toLocaleDateString()} · {sortedTasks.length} tasks shown
          </p>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-gray-300">
              <th className="py-2 pr-3">Task</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Priority</th>
              <th className="py-2 pr-3">Due</th>
              <th className="py-2">Assignees</th>
            </tr>
          </thead>
          <tbody>
            {sortedTasks.map((t) => (
              <tr key={t.id} className="border-b border-gray-200">
                <td className="py-2 pr-3 font-medium">{t.title}</td>
                <td className="py-2 pr-3">{t.status}</td>
                <td className="py-2 pr-3">{t.priority}</td>
                <td className="py-2 pr-3">{t.dueDate || '—'}</td>
                <td className="py-2">
                  {t.assignees
                    .map((uid) => activeProject.memberProfiles[uid]?.displayName || 'Member')
                    .join(', ') || 'Unassigned'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <ProjectModal
        open={projectModalState.open}
        mode="settings"
        initialTab={projectModalState.tab}
        project={activeProject}
        onClose={() => setProjectModalState((prev) => ({ ...prev, open: false }))}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title={`Delete ${selectedIds.size} selected tasks?`}
        description="Selected tasks will be permanently removed from this project."
        confirmLabel="Delete selected"
        onConfirm={async () => {
          const ids = Array.from(selectedIds);
          setBulkDeleteConfirm(false);
          clearSelection();
          await bulkDeleteTasks(ids);
        }}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
