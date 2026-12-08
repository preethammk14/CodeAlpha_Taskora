import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AuthScreen } from './components/AuthScreen';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusModeModal } from './components/FocusModeModal';
import { NotFoundView } from './components/NotFoundView';
import { ProductTourModal } from './components/ProductTourModal';
import { ProjectModal } from './components/ProjectModal';
import { SharedBoardView } from './components/SharedBoardView';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StandupPanel } from './components/StandupPanel';
import { TaskDrawer } from './components/TaskDrawer';
import { WorkspaceLayout } from './components/WorkspaceLayout';

const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const ProjectViews = lazy(() =>
  import('./components/ProjectViews').then((m) => ({ default: m.ProjectViews }))
);
const MyTasksView = lazy(() =>
  import('./components/MyTasksView').then((m) => ({ default: m.MyTasksView }))
);
const NotificationsView = lazy(() =>
  import('./components/NotificationsPanel').then((m) => ({ default: m.NotificationsView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

const ViewFallback: React.FC = () => (
  <div className="space-y-4 max-w-6xl mx-auto pt-2">
    <div className="h-10 w-64 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-28 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse"
        />
      ))}
    </div>
  </div>
);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

const AuthenticatedApp: React.FC = () => {
  const {
    workspaceView,
    setWorkspaceView,
    setProjectViewMode,
    activeProject,
    selectedTaskId,
    setSelectedTaskId,
    tourOpen,
    setTourOpen,
  } = useWorkspace();

  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gPendingUntilRef = useRef<number>(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        setShortcutsOpen(false);
        return;
      }

      if (e.key === 'Escape') {
        if (commandOpen) {
          setCommandOpen(false);
          return;
        }
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
      }

      if (isEditableElement(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (commandOpen || shortcutsOpen) return;

      const now = Date.now();
      const key = e.key.toLowerCase();

      if (gPendingUntilRef.current > now) {
        gPendingUntilRef.current = 0;
        if (key === 'd') {
          e.preventDefault();
          setWorkspaceView('dashboard');
          return;
        }
        if (key === 't') {
          e.preventDefault();
          setWorkspaceView('my-tasks');
          return;
        }
        if (key === 'b' && activeProject) {
          e.preventDefault();
          setWorkspaceView('project');
          setProjectViewMode('board');
          return;
        }
      }

      if (key === 'g') {
        gPendingUntilRef.current = now + 800;
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        setCreateTaskOpen(true);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen, shortcutsOpen, activeProject, setWorkspaceView, setProjectViewMode]);

  return (
    <WorkspaceLayout
      onQuickCreateTask={() => setCreateTaskOpen(true)}
      onOpenCommandPalette={() => setCommandOpen(true)}
      onOpenShortcuts={() => setShortcutsOpen(true)}
      searchInputRef={searchInputRef}
    >
      <Suspense fallback={<ViewFallback />}>
        {workspaceView === 'dashboard' && (
          <DashboardView onQuickCreateTask={() => setCreateTaskOpen(true)} />
        )}
        {workspaceView === 'project' && (
          <ProjectViews onQuickCreateTask={() => setCreateTaskOpen(true)} />
        )}
        {workspaceView === 'my-tasks' && (
          <MyTasksView onQuickCreateTask={() => setCreateTaskOpen(true)} />
        )}
        {workspaceView === 'notifications' && <NotificationsView />}
        {workspaceView === 'settings' && <SettingsView />}
      </Suspense>

      <TaskDrawer
        open={Boolean(selectedTaskId)}
        createMode={false}
        onClose={() => setSelectedTaskId(null)}
      />

      <TaskDrawer
        open={createTaskOpen}
        createMode
        onClose={() => setCreateTaskOpen(false)}
      />

      <ProjectModal
        open={createProjectOpen}
        mode="create"
        onClose={() => setCreateProjectOpen(false)}
      />

      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onQuickCreateTask={() => setCreateTaskOpen(true)}
        onCreateProject={() => setCreateProjectOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <FocusModeModal />
      <StandupPanel />
      <ProductTourModal open={tourOpen} onClose={() => setTourOpen(false)} />
    </WorkspaceLayout>
  );
};

const RootRouter: React.FC = () => {
  const { user, authReady } = useAuth();

  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const shareToken = params.get('share');
    if (shareToken && shareToken.trim()) {
      return <SharedBoardView shareToken={shareToken.trim()} />;
    }
    const path = window.location.pathname;
    if (path && path !== '/' && path !== '/index.html') {
      return <NotFoundView />;
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl accent-gradient-bg animate-pulse" />
          <p className="text-sm text-[var(--text-secondary)]">Loading Taskora...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <WorkspaceProvider>
      <AuthenticatedApp />
    </WorkspaceProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <RootRouter />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
