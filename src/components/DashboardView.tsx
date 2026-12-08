import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  FolderPlus,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatRelativeTime, formatShortDate, isTaskOverdue, startOfDay } from '../utils/date';
import { Avatar } from './Avatar';
import { ChartCanvas } from './ChartCanvas';
import { EmptyState } from './EmptyState';
import { OnboardingCard } from './OnboardingCard';
import { PageHeader } from './PageHeader';
import { ProjectModal } from './ProjectModal';

interface DashboardViewProps {
  onQuickCreateTask: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onQuickCreateTask }) => {
  const { resolvedTheme } = useTheme();
  const {
    projects,
    activeProject,
    setActiveProjectId,
    setWorkspaceView,
    columns,
    tasks,
    activity,
    starredProjectIds,
    completionStreakDays,
    toggleStarProject,
    setSelectedTaskId,
    setStandupOpen,
    loadingProjects,
    loadingBoard,
    projectsError,
    boardError,
    retrySync,
    generateWeeklySummary,
  } = useWorkspace();

  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryBusy, setAiSummaryBusy] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);

  const doneColIds = useMemo(
    () => new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id)),
    [columns]
  );

  const metrics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => doneColIds.has(t.columnId)).length;
    const inProgress = tasks.filter((t) => {
      const col = columns.find((c) => c.id === t.columnId);
      return col && !col.isDoneColumn && col.title.toLowerCase().includes('progress');
    }).length;
    const overdue = tasks.filter((t) => isTaskOverdue(t.dueDate, doneColIds.has(t.columnId))).length;
    const blocked = tasks.filter(
      (t) =>
        !doneColIds.has(t.columnId) &&
        (t.blockedBy || []).some((depId) => {
          const dep = tasks.find((d) => d.id === depId);
          return dep && !doneColIds.has(dep.columnId);
        })
    ).length;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysIso = sevenDaysAgo.toISOString().slice(0, 10);
    const completedThisWeek = tasks.filter(
      (t) => doneColIds.has(t.columnId) && t.completedAt && t.completedAt >= sevenDaysIso
    ).length;

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // 0-100 project health score with explicit reasons
    let score = 100;
    score -= overdue * 12;
    score -= blocked * 10;
    if (total > 0 && completionRate < 15) score -= 8;
    score = Math.max(15, Math.min(100, score));

    const reasons: string[] = [];
    if (overdue > 0) reasons.push(`${overdue} overdue`);
    if (blocked > 0) reasons.push(`${blocked} blocked`);
    if (reasons.length === 0) reasons.push('0 overdue, 0 blocked');

    let health: {
      score: number;
      reasons: string;
      label: 'On track' | 'At risk' | 'Off track';
      color: string;
      bg: string;
      Icon: typeof CheckCircle2;
    } = {
      score,
      reasons: reasons.join(', '),
      label: 'On track',
      color: 'text-[var(--color-success)]',
      bg: 'bg-[var(--color-success-bg)]',
      Icon: CheckCircle2,
    };
    if (score < 60) {
      health = {
        ...health,
        label: 'Off track',
        color: 'text-[var(--color-danger)]',
        bg: 'bg-[var(--color-danger-bg)]',
        Icon: ShieldAlert,
      };
    } else if (score < 85) {
      health = {
        ...health,
        label: 'At risk',
        color: 'text-[var(--color-warning)]',
        bg: 'bg-[var(--color-warning-bg)]',
        Icon: AlertTriangle,
      };
    }

    return {
      total,
      completed,
      inProgress,
      overdue,
      blocked,
      completedThisWeek,
      completionRate,
      health,
    };
  }, [tasks, columns, doneColIds]);

  const statusChartConfig = useMemo(() => {
    const labels = columns.map((c) => c.title);
    const data = columns.map((c) => tasks.filter((t) => t.columnId === c.id).length);
    return {
      type: 'doughnut' as const,
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: ['#64748B', '#6366F1', '#8B5CF6', '#EC4899', '#22C55E'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        cutout: '66%',
        plugins: { legend: { position: 'bottom' as const } },
      },
    };
  }, [columns, tasks]);

  const priorityChartConfig = useMemo(() => {
    const priorities = ['Low', 'Medium', 'High', 'Urgent'] as const;
    return {
      type: 'bar' as const,
      data: {
        labels: [...priorities],
        datasets: [
          {
            label: 'Tasks',
            data: priorities.map((p) => tasks.filter((t) => t.priority === p).length),
            backgroundColor: ['#64748B', '#6366F1', '#F59E0B', '#EF4444'],
            borderRadius: 6,
          },
        ],
      },
      options: {
        plugins: { legend: { display: false } },
      },
    };
  }, [tasks]);

  // 14-day Burndown Chart (Ideal vs Actual Remaining)
  const burndownChartConfig = useMemo(() => {
    const labels: string[] = [];
    const actualRemaining: number[] = [];
    const idealRemaining: number[] = [];
    const totalCount = Math.max(1, tasks.length);

    for (let i = 13; i >= 0; i--) {
      const d = startOfDay(new Date());
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));

      const doneByDay = tasks.filter(
        (t) => doneColIds.has(t.columnId) && t.completedAt && t.completedAt <= iso
      ).length;
      actualRemaining.push(Math.max(0, tasks.length - doneByDay));

      const progressFrac = (13 - i) / 13;
      idealRemaining.push(Math.round(totalCount * (1 - progressFrac)));
    }

    return {
      type: 'line' as const,
      data: {
        labels,
        datasets: [
          {
            label: 'Remaining open',
            data: actualRemaining,
            borderColor: '#6366F1',
            backgroundColor:
              resolvedTheme === 'dark' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.14)',
            fill: true,
            tension: 0.3,
            pointRadius: 2.5,
          },
          {
            label: 'Ideal pace',
            data: idealRemaining,
            borderColor: '#94A3B8',
            borderDash: [5, 5],
            fill: false,
            tension: 0,
            pointRadius: 0,
          },
        ],
      },
      options: {
        plugins: { legend: { position: 'bottom' as const } },
      },
    };
  }, [tasks, doneColIds, resolvedTheme]);

  // Weekly Velocity Chart (completed tasks per week across last 4 weeks)
  const velocityChartConfig = useMemo(() => {
    const labels: string[] = [];
    const counts: number[] = [];
    const today = startOfDay(new Date());

    for (let w = 3; w >= 0; w--) {
      const end = new Date(today);
      end.setDate(today.getDate() - w * 7);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      const startIso = start.toISOString().slice(0, 10);
      const endIso = end.toISOString().slice(0, 10);

      labels.push(w === 0 ? 'This week' : `${w}w ago`);
      const count = tasks.filter(
        (t) =>
          doneColIds.has(t.columnId) &&
          t.completedAt &&
          t.completedAt >= startIso &&
          t.completedAt <= endIso
      ).length;
      counts.push(count);
    }

    return {
      type: 'bar' as const,
      data: {
        labels,
        datasets: [
          {
            label: 'Tasks completed',
            data: counts,
            backgroundColor: '#22C55E',
            borderRadius: 6,
          },
        ],
      },
      options: {
        plugins: { legend: { display: false } },
      },
    };
  }, [tasks, doneColIds]);

  const workloadChartConfig = useMemo(() => {
    const members = activeProject ? Object.values(activeProject.memberProfiles) : [];
    return {
      type: 'bar' as const,
      data: {
        labels: members.map((m) => m.displayName.split(' ')[0]),
        datasets: [
          {
            label: 'Assigned tasks',
            data: members.map((m) => tasks.filter((t) => t.assignees.includes(m.uid)).length),
            backgroundColor: '#8B5CF6',
            borderRadius: 6,
          },
        ],
      },
      options: {
        plugins: { legend: { display: false } },
      },
    };
  }, [activeProject, tasks]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate && !doneColIds.has(t.columnId))
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
      .slice(0, 6);
  }, [tasks, doneColIds]);

  const handleGenerateAiSummary = async () => {
    if (aiSummaryBusy) return;
    setAiSummaryBusy(true);
    setAiSummaryError(null);
    try {
      const text = await generateWeeklySummary();
      setAiSummary(text);
    } catch (err) {
      setAiSummaryError(err instanceof Error ? err.message : 'Unable to generate AI summary.');
    } finally {
      setAiSummaryBusy(false);
    }
  };

  const HealthIcon = metrics.health.Icon;

  const kpiCards = [
    {
      label: 'Total Tasks',
      value: metrics.total,
      trend: `${columns.length} active stages`,
      accent: 'text-[var(--text-primary)]',
      iconBg: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
      Icon: Layers,
    },
    {
      label: 'Completed',
      value: metrics.completed,
      trend: `+${metrics.completedThisWeek} this week (${metrics.completionRate}%)`,
      accent: 'text-[var(--color-success)]',
      iconBg: 'bg-[var(--color-success-bg)] text-[var(--color-success)]',
      Icon: CheckCircle2,
    },
    {
      label: 'In Progress',
      value: metrics.inProgress,
      trend: 'Active sprint work',
      accent: 'text-[var(--accent-text)]',
      iconBg: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
      Icon: Clock,
    },
    {
      label: 'Overdue / Blocked',
      value: metrics.overdue,
      trend:
        metrics.overdue === 0 && metrics.blocked === 0
          ? 'All schedules nominal'
          : `${metrics.overdue} overdue · ${metrics.blocked} blocked`,
      accent: metrics.overdue > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--text-primary)]',
      iconBg:
        metrics.overdue > 0
          ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]'
          : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)]',
      Icon: AlertCircle,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Workspace Dashboard"
        subtitle={
          activeProject
            ? `Delivery metrics, velocity trends, and health insights for ${activeProject.name}.`
            : 'Create or select a project to inspect delivery metrics.'
        }
        badge={
          activeProject?.isSample ? (
            <span className="px-2 py-0.5 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)]">
              Sample
            </span>
          ) : undefined
        }
        actions={
          <>
            <div
              title="Consecutive days with completed tasks"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
            >
              <Flame className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
              <span className="font-mono-num">{completionStreakDays}d streak</span>
            </div>

            {activeProject && (
              <div
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold ${metrics.health.bg} ${metrics.health.color}`}
                title={metrics.health.reasons}
              >
                <HealthIcon className="w-4 h-4 shrink-0" />
                <span>
                  Health {metrics.health.score}/100 · {metrics.health.label} ({metrics.health.reasons})
                </span>
              </div>
            )}

            {activeProject && (
              <button
                type="button"
                onClick={() => void handleGenerateAiSummary()}
                disabled={aiSummaryBusy}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white accent-gradient-bg hover:opacity-95 disabled:opacity-60"
              >
                {aiSummaryBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{aiSummaryBusy ? 'Summarizing...' : 'AI Summary'}</span>
              </button>
            )}

            {activeProject && (
              <button
                type="button"
                onClick={() => setStandupOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Daily Standup</span>
              </button>
            )}
          </>
        }
      />

      {/* Recoverable Sync Error Banner */}
      {(projectsError || boardError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/40 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--color-danger)] shrink-0" />
            <span>{projectsError || boardError}</span>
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

      {/* AI Weekly Summary Result Card */}
      {(aiSummary || aiSummaryError) && (
        <section className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--accent-indigo)]/40 shadow-[var(--shadow-card)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-text)]" />
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                AI Weekly Progress Summary
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setAiSummary(null);
                setAiSummaryError(null);
              }}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Dismiss
            </button>
          </div>
          {aiSummaryError ? (
            <p className="text-xs text-[var(--color-danger)]">{aiSummaryError}</p>
          ) : (
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
              {aiSummary}
            </p>
          )}
        </section>
      )}

      {/* Equal-Height KPI Cards */}
      {loadingProjects ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {kpiCards.map((kpi) => {
            const Icon = kpi.Icon;
            return (
              <div
                key={kpi.label}
                className="h-full flex flex-col justify-between p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] transition-all duration-150"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{kpi.label}</p>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <p className={`font-display text-3xl font-bold font-mono-num ${kpi.accent}`}>
                    {kpi.value}
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] mt-1.5">
                    <TrendingUp className="w-3 h-3 shrink-0" />
                    <span>{kpi.trend}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3-Step Skippable Onboarding Checklist */}
      <OnboardingCard
        onCreateProject={() => setCreateProjOpen(true)}
        onInviteTeammate={() => setInviteModalOpen(true)}
        onCreateTask={onQuickCreateTask}
      />

      {/* My Projects Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">My Projects</h2>
          <button
            type="button"
            onClick={() => setCreateProjOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New project</span>
          </button>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            variant="projects"
            title="No projects yet"
            description="Create a project to spin up your Kanban board, invite teammates, and track velocity."
            actionLabel="Create first project"
            onAction={() => setCreateProjOpen(true)}
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((proj) => {
              const total = proj.taskCounts?.total || 0;
              const done = proj.taskCounts?.completed || 0;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const radius = 18;
              const circumference = 2 * Math.PI * radius;
              const dashOffset = circumference - (pct / 100) * circumference;
              const starred = starredProjectIds.includes(proj.id);
              const members = Object.values(proj.memberProfiles);

              return (
                <div
                  key={proj.id}
                  className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] transition-all duration-150 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProjectId(proj.id);
                        setWorkspaceView('project');
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color }}
                        />
                        <h3 className="font-display text-base font-semibold text-[var(--text-primary)] truncate hover:text-[var(--accent-text)]">
                          {proj.name}
                        </h3>
                        {proj.isSample && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] shrink-0">
                            Sample
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
                        {proj.description || 'Collaborative project workspace'}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleStarProject(proj.id)}
                        title={starred ? 'Remove from favorites' : 'Favorite project'}
                        aria-label={starred ? `Unstar ${proj.name}` : `Star ${proj.name}`}
                        className={`p-1.5 rounded-lg ${
                          starred ? 'text-[var(--color-warning)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Star className="w-4 h-4" fill={starred ? 'currentColor' : 'none'} />
                      </button>

                      <div className="relative w-11 h-11 flex items-center justify-center">
                        <svg width="44" height="44" className="-rotate-90" aria-hidden="true">
                          <circle
                            cx="22"
                            cy="22"
                            r={radius}
                            fill="none"
                            stroke="var(--border-hairline)"
                            strokeWidth="3.5"
                          />
                          <circle
                            cx="22"
                            cy="22"
                            r={radius}
                            fill="none"
                            stroke={proj.color || '#6366F1'}
                            strokeWidth="3.5"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="absolute text-[10px] font-mono-num font-semibold text-[var(--text-primary)]">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--border-hairline)]">
                    <div className="flex -space-x-1.5 items-center">
                      {members.slice(0, 4).map((m) => (
                        <Avatar
                          key={m.uid}
                          name={m.displayName}
                          src={m.photoURL}
                          size="xs"
                          className="ring-2 ring-[var(--bg-surface)]"
                        />
                      ))}
                      {members.length > 4 && (
                        <span className="w-6 h-6 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-strong)] text-[10px] font-semibold text-[var(--text-secondary)] flex items-center justify-center ring-2 ring-[var(--bg-surface)]">
                          +{members.length - 4}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono-num text-[var(--text-muted)]">
                      {done}/{total} done
                      {proj.deadline ? ` · Due ${formatShortDate(proj.deadline)}` : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Analytics & Insights Charts Grid */}
      {activeProject && (
        loadingBoard ? (
          <div className="grid md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            <div className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Sprint Burndown (14 Days)
              </h3>
              <ChartCanvas config={burndownChartConfig} height={220} ariaLabel="14-day burndown chart" />
            </div>

            <div className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Weekly Velocity (Tasks Completed)
              </h3>
              <ChartCanvas config={velocityChartConfig} height={220} ariaLabel="Weekly velocity bar chart" />
            </div>

            <div className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Tasks by Status</h3>
              <ChartCanvas config={statusChartConfig} height={220} ariaLabel="Tasks by status donut chart" />
            </div>

            <div className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Tasks by Priority</h3>
              <ChartCanvas config={priorityChartConfig} height={220} ariaLabel="Tasks by priority bar chart" />
            </div>

            <div className="md:col-span-2 p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Workload per Member
              </h3>
              <ChartCanvas config={workloadChartConfig} height={200} ariaLabel="Workload per member bar chart" />
            </div>
          </div>
        )
      )}

      {/* Deadlines & Activity Feed */}
      {activeProject && (
        <div className="grid lg:grid-cols-2 gap-5">
          <section className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-text)]" />
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Upcoming Deadlines
              </h3>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">No upcoming task deadlines scheduled.</p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {upcomingDeadlines.map((t) => {
                  const overdue = isTaskOverdue(t.dueDate, false);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setWorkspaceView('project');
                        setSelectedTaskId(t.id);
                      }}
                      className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:text-[var(--accent-text)] transition-colors"
                    >
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {t.title}
                      </span>
                      <span
                        className={`text-xs font-mono-num shrink-0 ${
                          overdue ? 'text-[var(--color-danger)] font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {overdue ? `Overdue · ${formatShortDate(t.dueDate)}` : formatShortDate(t.dueDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="p-5 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--accent-pink)]" />
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Recent Activity
              </h3>
            </div>

            {activity.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">Activity updates will appear here in real time.</p>
            ) : (
              <div className="space-y-3">
                {activity.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3">
                    <Avatar name={entry.actorName} src={entry.actorPhoto} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[var(--text-primary)]">
                        <span className="font-semibold">{entry.actorName}</span> · {entry.action}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {entry.details} · {formatRelativeTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ProjectModal
        open={createProjOpen}
        mode="create"
        onClose={() => setCreateProjOpen(false)}
      />

      <ProjectModal
        open={inviteModalOpen}
        mode="settings"
        initialTab="members"
        project={activeProject}
        onClose={() => setInviteModalOpen(false)}
      />
    </div>
  );
};
