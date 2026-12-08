import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckSquare,
  ChevronDown,
  Command,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from './Avatar';
import { NotificationBell } from './NotificationsPanel';
import { ProjectModal } from './ProjectModal';
import { PWAInstallButton } from './PWAInstallButton';
import { TaskoraLogo } from './TaskoraLogo';

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  onQuickCreateTask: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  children,
  onQuickCreateTask,
  onOpenCommandPalette,
  onOpenShortcuts,
  searchInputRef,
}) => {
  const {
    user,
    profile,
    isVerified,
    resendVerification,
    refreshUserSession,
    changeThemeAndPersist,
    logout,
  } = useAuth();
  const { resolvedTheme } = useTheme();
  const {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    workspaceView,
    setWorkspaceView,
    unreadCount,
    filters,
    setFilters,
    starredProjectIds,
    toggleStarProject,
    pendingInvite,
    acceptPendingInvite,
    dismissPendingInvite,
  } = useWorkspace();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [resending, setResending] = useState(false);

  const switcherRef = useRef<HTMLDivElement>(null);
  const avatarMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const activeProjects = projects.filter((p) => !p.archived);
  const sortedProjects = [...activeProjects].sort((a, b) => {
    const aStar = starredProjectIds.includes(a.id) ? 0 : 1;
    const bStar = starredProjectIds.includes(b.id) ? 0 : 1;
    return aStar - bStar;
  });

  const displayName = profile?.displayName || user?.displayName || 'Workspace User';
  const photoURL = profile?.photoURL || user?.photoURL || undefined;

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'my-tasks' as const, label: 'My Tasks', icon: CheckSquare },
    { id: 'notifications' as const, label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  const handleToggleTopTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    void changeThemeAndPersist(next);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--border-hairline)] shrink-0">
        <button
          type="button"
          onClick={() => {
            setWorkspaceView('dashboard');
            setMobileNavOpen(false);
          }}
          className="text-left"
        >
          <TaskoraLogo size={30} />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Rich Project Switcher (no truncation inside select!) */}
      <div ref={switcherRef} className="px-3 pt-4 pb-2 relative">
        <button
          type="button"
          onClick={() => setSwitcherOpen((v) => !v)}
          aria-expanded={switcherOpen}
          aria-label="Switch active project"
          title={activeProject ? activeProject.name : 'Select project'}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {activeProject ? (
              <>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeProject.color }}
                />
                <span className="text-sm font-semibold text-[var(--text-primary)] leading-snug break-words">
                  {activeProject.name}
                </span>
                {activeProject.isSample && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] shrink-0">
                    Sample
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm text-[var(--text-secondary)]">Select project</span>
            )}
          </div>
          <ChevronDown
            className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
              switcherOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {switcherOpen && (
          <div className="absolute left-3 right-3 mt-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] py-1.5 z-40 max-h-64 overflow-y-auto">
            {activeProjects.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[var(--text-muted)]">No active projects</p>
            ) : (
              activeProjects.map((p) => {
                const selected = p.id === activeProjectId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActiveProjectId(p.id);
                      setWorkspaceView('project');
                      setSwitcherOpen(false);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                      <span className="break-words">{p.name}</span>
                      {p.isSample && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] shrink-0">
                          Sample
                        </span>
                      )}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      <nav aria-label="Primary navigation" className="px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = workspaceView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setWorkspaceView(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                <span>{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span className="font-mono-num text-xs font-bold text-[var(--accent-text)]">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Projects List */}
      <div className="flex-1 overflow-y-auto px-3 pt-4 pb-3">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">Projects</span>
          <button
            type="button"
            onClick={() => setCreateProjOpen(true)}
            title="Create new project"
            aria-label="Create new project"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-1">
          {sortedProjects.map((proj) => {
            const isSelected = workspaceView === 'project' && activeProjectId === proj.id;
            const starred = starredProjectIds.includes(proj.id);
            return (
              <div
                key={proj.id}
                className={`group flex items-center justify-between rounded-xl px-2.5 py-2 transition-colors ${
                  isSelected
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  title={proj.name}
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    setWorkspaceView('project');
                    setMobileNavOpen(false);
                  }}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: proj.color }}
                  />
                  <span className="text-sm truncate">{proj.name}</span>
                  {proj.isSample && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] shrink-0">
                      Sample
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleStarProject(proj.id)}
                  title={starred ? 'Remove from favorites' : 'Favorite project'}
                  aria-label={starred ? `Unstar ${proj.name}` : `Star ${proj.name}`}
                  className={`p-1 rounded-md transition-opacity ${
                    starred
                      ? 'text-[var(--color-warning)] opacity-100'
                      : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" fill={starred ? 'currentColor' : 'none'} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={() => setCreateProjOpen(true)}
          className="w-full min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>New Project</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-68 lg:shrink-0 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[var(--overlay-backdrop)]"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 px-4 sm:px-6 bg-[var(--bg-surface)]/92 backdrop-blur-md border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search tasks across workspace"
                value={filters.search}
                onChange={(e) => {
                  const val = e.target.value;
                  setFilters((prev) => ({ ...prev, search: val }));
                  if (val && workspaceView !== 'project' && workspaceView !== 'my-tasks' && activeProject) {
                    setWorkspaceView('project');
                  }
                }}
                placeholder="Search tasks, labels, assignees... (/)"
                className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Open command palette (Ctrl+K)"
              aria-label="Open command palette"
              className="hidden md:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-base)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors shrink-0"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="font-mono-num">Ctrl+K</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onQuickCreateTask}
              title="Create new task (N)"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 shadow-[var(--shadow-card)]"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Task</span>
              <span className="sm:hidden">New</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTopTheme}
              title={resolvedTheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
              aria-label={resolvedTheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-[var(--color-warning)]" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--accent-text)]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <NotificationBell />

            <div ref={avatarMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAvatarMenuOpen((v) => !v)}
                title="Account menu"
                aria-label="Account menu"
                aria-expanded={avatarMenuOpen}
                className="flex items-center gap-2 p-1 rounded-full hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <Avatar name={displayName} src={photoURL} size="sm" />
              </button>

              {avatarMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] py-2 z-40">
                  <div className="px-4 py-2 border-b border-[var(--border-hairline)]">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{displayName}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceView('settings');
                      setAvatarMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    Profile & settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarMenuOpen(false);
                      void logout();
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Email Verification Notice */}
        {user && !isVerified && (
          <div className="no-print px-4 sm:px-6 py-3 bg-[var(--color-warning-bg)] border-b border-[var(--color-warning)]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-[var(--text-primary)]">
              Please verify your email address (<span className="font-semibold">{user.email}</span>) to create and sync live projects. You can explore the Sample Project in the meantime.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resending}
                onClick={async () => {
                  setResending(true);
                  try {
                    await resendVerification();
                  } finally {
                    setResending(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)]"
              >
                {resending ? 'Sending...' : 'Resend link'}
              </button>
              <button
                type="button"
                onClick={() => void refreshUserSession()}
                className="px-3 py-1.5 rounded-lg font-semibold text-white accent-gradient-bg"
              >
                I verified
              </button>
            </div>
          </div>
        )}

        {/* Pending Invite Banner */}
        {pendingInvite && (
          <div className="no-print px-4 sm:px-6 py-3 bg-[var(--accent-soft)] border-b border-[var(--accent-indigo)]/35 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-[var(--text-primary)]">
              <span className="font-semibold">{pendingInvite.invitedByName}</span> invited you to join{' '}
              <span className="font-semibold">{pendingInvite.projectName}</span> as {pendingInvite.role}.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dismissPendingInvite}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => void acceptPendingInvite()}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white accent-gradient-bg"
              >
                Accept invite
              </button>
            </div>
          </div>
        )}

        {/* Workspace Main Viewport with generous top padding so titles never clip */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7 pb-24 md:pb-10 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (<768px): Dashboard, Tasks, +, Notifications, Profile */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-hairline)] grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setWorkspaceView('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            workspaceView === 'dashboard' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => setWorkspaceView('my-tasks')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            workspaceView === 'my-tasks' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Tasks</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onQuickCreateTask}
            aria-label="Create new task"
            className="w-11 h-11 rounded-2xl accent-gradient-bg text-white flex items-center justify-center shadow-[var(--shadow-card)] active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setWorkspaceView('notifications')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium relative ${
            workspaceView === 'notifications' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Alerts</span>
          {unreadCount > 0 && (
            <span className="absolute top-2 right-5 w-2 h-2 rounded-full bg-[var(--accent-pink)]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setWorkspaceView('settings')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            workspaceView === 'settings' ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile</span>
        </button>
      </nav>

      <ProjectModal
        open={createProjOpen}
        mode="create"
        onClose={() => setCreateProjOpen(false)}
      />
    </div>
  );
};
