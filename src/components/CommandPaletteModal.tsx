import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckSquare,
  Compass,
  Download,
  Filter,
  FolderKanban,
  HelpCircle,
  Kanban,
  LayoutDashboard,
  Moon,
  Plus,
  Printer,
  Rows3,
  Search,
  Settings,
  Share2,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { exportProjectToCsv, triggerProjectPdfPrint } from '../utils/exportProject';
import { Avatar } from './Avatar';
import { PriorityBadge } from './PriorityBadge';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onQuickCreateTask: () => void;
  onCreateProject: () => void;
  onOpenShortcuts: () => void;
}

interface PaletteItem {
  id: string;
  section: 'Actions' | 'Tasks' | 'Projects' | 'People';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onQuickCreateTask,
  onCreateProject,
  onOpenShortcuts,
}) => {
  const { changeThemeAndPersist } = useAuth();
  const { resolvedTheme } = useTheme();
  const { pushToast } = useToast();
  const {
    projects,
    activeProject,
    columns,
    tasks,
    allMyTasks,
    swimlanesByAssignee,
    setSwimlanesByAssignee,
    setTourOpen,
    enableShareBoard,
    setActiveProjectId,
    setWorkspaceView,
    setProjectViewMode,
    setSelectedTaskId,
    setFilters,
    setStandupOpen,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: PaletteItem[] = [
      {
        id: 'act-new-task',
        section: 'Actions',
        title: 'Create new task',
        subtitle: 'Open task composer (N)',
        icon: <Plus className="w-4 h-4 text-[var(--accent-text)]" />,
        run: () => {
          onClose();
          onQuickCreateTask();
        },
      },
      {
        id: 'act-new-proj',
        section: 'Actions',
        title: 'Create new project',
        subtitle: 'Start a fresh Kanban workspace',
        icon: <FolderKanban className="w-4 h-4 text-[var(--accent-text)]" />,
        run: () => {
          onClose();
          onCreateProject();
        },
      },
      {
        id: 'act-toggle-theme',
        section: 'Actions',
        title: resolvedTheme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme',
        subtitle: 'Instant workspace appearance toggle',
        icon:
          resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-[var(--color-warning)]" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--accent-text)]" />
          ),
        run: () => {
          void changeThemeAndPersist(resolvedTheme === 'dark' ? 'light' : 'dark');
          onClose();
        },
      },
      {
        id: 'act-toggle-swimlanes',
        section: 'Actions',
        title: swimlanesByAssignee ? 'Disable Assignee Swimlanes' : 'Enable Assignee Swimlanes',
        subtitle: 'Group Kanban board rows by teammate',
        icon: <Rows3 className="w-4 h-4 text-[var(--accent-text)]" />,
        run: () => {
          setSwimlanesByAssignee((v) => !v);
          if (activeProject) {
            setWorkspaceView('project');
            setProjectViewMode('board');
          }
          onClose();
        },
      },
      {
        id: 'act-filter-urgent',
        section: 'Actions',
        title: 'Filter: Urgent Priority Tasks',
        subtitle: 'Jump to project board filtered to Urgent items',
        icon: <Filter className="w-4 h-4 text-[var(--color-danger)]" />,
        run: () => {
          setFilters((prev) => ({ ...prev, priority: 'Urgent' }));
          if (activeProject) setWorkspaceView('project');
          onClose();
        },
      },
      {
        id: 'act-export-csv',
        section: 'Actions',
        title: 'Export Active Project to CSV',
        subtitle: activeProject ? `Download ${activeProject.name} tasks spreadsheet` : 'Open a project first',
        icon: <Download className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          if (activeProject) {
            exportProjectToCsv({
              projectName: activeProject.name,
              tasks,
              columns,
              memberProfiles: activeProject.memberProfiles,
            });
            pushToast({ type: 'success', title: 'Exported project CSV' });
          } else {
            pushToast({ type: 'info', title: 'Select a project first to export' });
          }
          onClose();
        },
      },
      {
        id: 'act-export-pdf',
        section: 'Actions',
        title: 'Print / Export Project Report (PDF)',
        subtitle: activeProject ? `Print clean report for ${activeProject.name}` : 'Open a project first',
        icon: <Printer className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          if (activeProject) {
            setWorkspaceView('project');
            window.setTimeout(() => triggerProjectPdfPrint(), 120);
          } else {
            pushToast({ type: 'info', title: 'Select a project first to print' });
          }
          onClose();
        },
      },
      {
        id: 'act-share-board',
        section: 'Actions',
        title: 'Copy Read-Only Share Board Link',
        subtitle: activeProject ? `Share ${activeProject.name} with external viewers` : 'Open a project first',
        icon: <Share2 className="w-4 h-4 text-[var(--accent-text)]" />,
        run: () => {
          onClose();
          if (!activeProject) {
            pushToast({ type: 'info', title: 'Select a project first' });
            return;
          }
          void (async () => {
            const token = await enableShareBoard();
            if (token) {
              const link = `${window.location.origin}/?share=${token}`;
              try {
                await navigator.clipboard.writeText(link);
                pushToast({ type: 'success', title: 'Share board link copied' });
              } catch {
                pushToast({ type: 'info', title: 'Share link ready', description: link });
              }
            }
          })();
        },
      },
      {
        id: 'act-go-dash',
        section: 'Actions',
        title: 'Go to Dashboard',
        subtitle: 'G then D',
        icon: <LayoutDashboard className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          setWorkspaceView('dashboard');
          onClose();
        },
      },
      {
        id: 'act-go-tasks',
        section: 'Actions',
        title: 'Go to My Tasks',
        subtitle: 'G then T',
        icon: <CheckSquare className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          setWorkspaceView('my-tasks');
          onClose();
        },
      },
      {
        id: 'act-go-board',
        section: 'Actions',
        title: 'Go to Project Board',
        subtitle: 'G then B',
        icon: <Kanban className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          if (activeProject) {
            setWorkspaceView('project');
            setProjectViewMode('board');
          }
          onClose();
        },
      },
      {
        id: 'act-go-notif',
        section: 'Actions',
        title: 'Open Notifications',
        icon: <Bell className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          setWorkspaceView('notifications');
          onClose();
        },
      },
      {
        id: 'act-go-settings',
        section: 'Actions',
        title: 'Open Settings',
        icon: <Settings className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          setWorkspaceView('settings');
          onClose();
        },
      },
      {
        id: 'act-standup',
        section: 'Actions',
        title: 'Open Daily Standup',
        icon: <Users className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          setStandupOpen(true);
          onClose();
        },
      },
      {
        id: 'act-tour',
        section: 'Actions',
        title: 'Start Guided Product Tour',
        subtitle: 'Walk through Taskora features',
        icon: <Compass className="w-4 h-4 text-[var(--accent-text)]" />,
        run: () => {
          onClose();
          setTourOpen(true);
        },
      },
      {
        id: 'act-shortcuts',
        section: 'Actions',
        title: 'Keyboard Shortcuts',
        subtitle: 'Press ? anytime',
        icon: <HelpCircle className="w-4 h-4 text-[var(--text-secondary)]" />,
        run: () => {
          onClose();
          onOpenShortcuts();
        },
      },
    ];

    const mergedTasksMap = new Map<string, (typeof tasks)[number]>();
    [...tasks, ...allMyTasks].forEach((t) => mergedTasksMap.set(t.id, t));
    const taskItems: PaletteItem[] = Array.from(mergedTasksMap.values()).map((t) => {
      const proj = projects.find((p) => p.id === t.projectId);
      return {
        id: `task-${t.id}`,
        section: 'Tasks',
        title: t.title,
        subtitle: `${proj?.name || 'Project'} · ${t.status}`,
        icon: <CheckSquare className="w-4 h-4 text-[var(--accent-text)]" />,
        badge: <PriorityBadge priority={t.priority} />,
        run: () => {
          if (t.projectId) setActiveProjectId(t.projectId);
          setWorkspaceView('project');
          setSelectedTaskId(t.id);
          onClose();
        },
      };
    });

    const projectItems: PaletteItem[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      section: 'Projects',
      title: p.name,
      subtitle: p.isSample ? 'Sample workspace' : `${p.taskCounts?.total || 0} tasks`,
      icon: (
        <span
          className="w-3 h-3 rounded-full inline-block"
          style={{ backgroundColor: p.color || '#6366F1' }}
        />
      ),
      run: () => {
        setActiveProjectId(p.id);
        setWorkspaceView('project');
        onClose();
      },
    }));

    const peopleMap = new Map<string, { uid: string; displayName: string; photoURL?: string; role: string }>();
    projects.forEach((p) => {
      Object.values(p.memberProfiles).forEach((m) => {
        if (!peopleMap.has(m.uid)) peopleMap.set(m.uid, m);
      });
    });
    const peopleItems: PaletteItem[] = Array.from(peopleMap.values()).map((m) => ({
      id: `person-${m.uid}`,
      section: 'People',
      title: m.displayName,
      subtitle: `Filter tasks assigned to ${m.displayName} (${m.role})`,
      icon: <Avatar name={m.displayName} src={m.photoURL} size="xs" />,
      run: () => {
        setFilters((prev) => ({ ...prev, assignee: m.uid }));
        setWorkspaceView('project');
        onClose();
      },
    }));

    const all = [...quickActions, ...taskItems, ...projectItems, ...peopleItems];
    if (!q) {
      return [...quickActions.slice(0, 6), ...taskItems.slice(0, 5), ...projectItems.slice(0, 4)];
    }
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
          item.section.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [
    query,
    resolvedTheme,
    activeProject,
    projects,
    tasks,
    allMyTasks,
    changeThemeAndPersist,
    setWorkspaceView,
    setProjectViewMode,
    setActiveProjectId,
    setSelectedTaskId,
    setFilters,
    setStandupOpen,
    onClose,
    onQuickCreateTask,
    onCreateProject,
    onOpenShortcuts,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-[75] flex items-start justify-center pt-[10vh] bg-[var(--overlay-backdrop)] backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, projects, people, or run a command..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
              No matching tasks, projects, people, or actions.
            </div>
          ) : (
            items.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.run}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    selected
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[var(--bg-base)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {item.title}
                      </p>
                      {item.subtitle && (
                        <p className="text-xs text-[var(--text-muted)] truncate">{item.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge}
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      {item.section}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-base)]/60 text-[11px] text-[var(--text-muted)]">
          <span>Use ↑ ↓ to navigate · Enter to select</span>
          <span className="font-mono-num">Esc to close</span>
        </div>
      </div>
    </div>
  );
};
