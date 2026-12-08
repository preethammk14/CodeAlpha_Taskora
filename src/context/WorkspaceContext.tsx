import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { buildSampleWorkspace, SAMPLE_PROJECT_ID } from '../data/sampleWorkspace';
import { getFriendlyFirestoreError } from '../lib/firebase';
import {
  acceptProjectInvite,
  addTaskComment,
  batchDeleteTasksDoc,
  batchReorderTasks,
  batchUpdateTasksDoc,
  createBoardColumn,
  createProjectInvite,
  createProjectWithDefaults,
  createTaskDoc,
  deleteBoardColumn,
  deleteProjectDoc,
  deleteTaskComment,
  deleteTaskDoc,
  disableSharedBoardSnapshot,
  editTaskComment,
  getInviteDetails,
  logProjectActivity,
  markAllNotificationsRead,
  markNotificationRead,
  publishSharedBoardSnapshot,
  removeBoardPresence,
  revokeProjectInvite,
  subscribeProjectActivity,
  subscribeProjectColumns,
  subscribeProjectInvites,
  subscribeProjectPresence,
  subscribeProjectTasks,
  subscribeTaskComments,
  subscribeUserNotifications,
  subscribeUserProjects,
  syncProjectTaskCounts,
  toggleCommentReaction,
  updateBoardColumn,
  updateProjectSettings,
  updateTaskDoc,
  upsertBoardPresence,
} from '../services/firestoreService';
import type {
  ActivityEntry,
  AppNotification,
  BoardColumn,
  BoardPresence,
  Project,
  ProjectInvite,
  ProjectRole,
  ProjectViewMode,
  SavedFilterView,
  TaskComment,
  TaskFilterState,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
  WorkspaceView,
} from '../types/taskora';
import { addDaysIso, isTaskOverdue, startOfDay } from '../utils/date';
import { generateSafeId, sanitizePlainText } from '../utils/sanitize';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface WorkspaceContextValue {
  projects: Project[];
  activeProject: Project | null;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  workspaceView: WorkspaceView;
  setWorkspaceView: (view: WorkspaceView) => void;
  projectViewMode: ProjectViewMode;
  setProjectViewMode: (mode: ProjectViewMode) => void;
  columns: BoardColumn[];
  tasks: TaskItem[];
  allMyTasks: TaskItem[];
  activity: ActivityEntry[];
  notifications: AppNotification[];
  unreadCount: number;
  presenceViewers: BoardPresence[];
  invites: ProjectInvite[];
  filters: TaskFilterState;
  setFilters: React.Dispatch<React.SetStateAction<TaskFilterState>>;
  resetFilters: () => void;
  savedViews: SavedFilterView[];
  saveFilterView: (name: string) => void;
  deleteFilterView: (viewId: string) => void;
  applyFilterView: (view: SavedFilterView) => void;
  swimlanesByAssignee: boolean;
  setSwimlanesByAssignee: React.Dispatch<React.SetStateAction<boolean>>;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  focusTaskId: string | null;
  setFocusTaskId: (id: string | null) => void;
  standupOpen: boolean;
  setStandupOpen: (open: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  loadingProjects: boolean;
  loadingBoard: boolean;
  projectsError: string | null;
  boardError: string | null;
  retrySync: () => void;
  currentUserRole: ProjectRole;
  canEditTasks: boolean;
  canManageProject: boolean;
  starredProjectIds: string[];
  completionStreakDays: number;
  toggleStarProject: (projectId: string) => Promise<void>;
  createProject: (input: {
    name: string;
    description: string;
    color: string;
    icon: string;
    deadline?: string;
  }) => Promise<string | null>;
  editProject: (
    projectId: string,
    patch: Partial<
      Pick<
        Project,
        'name' | 'description' | 'color' | 'icon' | 'deadline' | 'archived' | 'members' | 'memberIds' | 'memberProfiles' | 'shareToken'
      >
    >
  ) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  addColumn: (title: string, wipLimit?: number) => Promise<void>;
  updateColumn: (
    columnId: string,
    patch: Partial<Pick<BoardColumn, 'title' | 'order' | 'wipLimit' | 'isDoneColumn'>>
  ) => Promise<void>;
  deleteColumn: (columnId: string) => Promise<void>;
  createTask: (
    task: Omit<TaskItem, 'id' | 'projectId' | 'creatorId' | 'commentCount' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  updateTask: (taskId: string, patch: Partial<TaskItem>, logLabel?: string) => Promise<void>;
  completeTaskByProject: (projectId: string, taskId: string) => Promise<void>;
  moveTask: (taskId: string, targetColumnId: string, targetOrder?: number) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTaskTimer: (taskId: string) => Promise<void>;
  bulkMoveTasks: (taskIds: string[], targetColumnId: string) => Promise<void>;
  bulkUpdatePriority: (taskIds: string[], priority: TaskPriority) => Promise<void>;
  bulkAssignMember: (taskIds: string[], assigneeUid: string) => Promise<void>;
  bulkDeleteTasks: (taskIds: string[]) => Promise<void>;
  subscribeCommentsForTask: (taskId: string, cb: (comments: TaskComment[]) => void) => () => void;
  addComment: (taskId: string, body: string, mentions: string[]) => Promise<void>;
  editComment: (taskId: string, commentId: string, body: string, mentions: string[]) => Promise<void>;
  toggleReaction: (taskId: string, commentId: string, emoji: string) => Promise<void>;
  deleteComment: (taskId: string, commentId: string) => Promise<void>;
  createInvite: (
    invitedEmail: string,
    role: 'Admin' | 'Member' | 'Viewer',
    expiresInHours?: number | null
  ) => Promise<string | null>;
  revokeInvite: (inviteId: string) => Promise<void>;
  pendingInvite: ProjectInvite | null;
  acceptPendingInvite: () => Promise<void>;
  dismissPendingInvite: () => void;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  openNotificationTarget: (n: AppNotification) => void;
  enableShareBoard: () => Promise<string | null>;
  disableShareBoard: () => Promise<void>;
  smartAddTask: (promptText: string) => Promise<boolean>;
  generateWeeklySummary: () => Promise<string>;
}

const DEFAULT_FILTERS: TaskFilterState = {
  search: '',
  assignee: 'all',
  priority: 'all',
  label: 'all',
  status: 'all',
  dueFilter: 'all',
};

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

function fireDoneConfetti() {
  try {
    void confetti({
      particleCount: 65,
      spread: 68,
      origin: { y: 0.68 },
      colors: ['#6366F1', '#8B5CF6', '#EC4899', '#22C55E'],
    });
  } catch {
    // Ignore confetti failures in headless environments
  }
}

function computeNextRecurrenceDate(currentDate: string | undefined, recurrence: TaskRecurrence): string {
  const base = currentDate ? new Date(currentDate) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  if (recurrence === 'daily') validBase.setDate(validBase.getDate() + 1);
  else if (recurrence === 'weekly') validBase.setDate(validBase.getDate() + 7);
  else if (recurrence === 'monthly') validBase.setMonth(validBase.getMonth() + 1);
  return validBase.toISOString().slice(0, 10);
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, authReady, isVerified, updateUserProfile } = useAuth();
  const { pushToast } = useToast();

  const [sampleState, setSampleState] = useState(() =>
    buildSampleWorkspace(
      user
        ? {
            uid: user.uid,
            displayName: profile?.displayName || user.displayName || 'You',
            photoURL: profile?.photoURL || user.photoURL || undefined,
          }
        : undefined
    )
  );

  // Keep current user synced inside sample workspace profile
  useEffect(() => {
    if (!user) return;
    setSampleState((prev) => {
      const uid = user.uid;
      const displayName = profile?.displayName || user.displayName || 'You';
      const photoURL = profile?.photoURL || user.photoURL || undefined;
      return {
        ...prev,
        project: {
          ...prev.project,
          ownerId: uid,
          members: { ...prev.project.members, [uid]: 'Owner' },
          memberIds: Array.from(new Set([uid, ...prev.project.memberIds])),
          memberProfiles: {
            ...prev.project.memberProfiles,
            [uid]: { uid, displayName, photoURL, role: 'Owner' },
          },
        },
      };
    });
  }, [user, profile?.displayName, profile?.photoURL]);

  const [firestoreProjects, setFirestoreProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('dashboard');
  const [projectViewMode, setProjectViewMode] = useState<ProjectViewMode>('board');

  const [fsColumns, setFsColumns] = useState<BoardColumn[]>([]);
  const [fsTasks, setFsTasks] = useState<TaskItem[]>([]);
  const [fsActivity, setFsActivity] = useState<ActivityEntry[]>([]);
  const [fsPresence, setFsPresence] = useState<BoardPresence[]>([]);
  const [fsInvites, setFsInvites] = useState<ProjectInvite[]>([]);
  const [fsNotifications, setFsNotifications] = useState<AppNotification[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [sampleNotifications, setSampleNotifications] = useState<AppNotification[]>(() => [
    {
      id: 'sn_1',
      recipientUid: 'sample',
      actorId: 'sample_maya',
      actorName: 'Maya Lin',
      projectId: SAMPLE_PROJECT_ID,
      taskId: 'st_12',
      type: 'assigned',
      title: 'Assigned to task',
      message: 'Maya Lin assigned you to "Real-time presence cursors & board viewers".',
      read: false,
      createdAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    },
    {
      id: 'sn_2',
      recipientUid: 'sample',
      actorId: 'sample_marcus',
      actorName: 'Marcus Vance',
      projectId: SAMPLE_PROJECT_ID,
      taskId: 'st_6',
      type: 'due_soon',
      title: 'Deadline passed',
      message: '"Implement SSO SAML metadata validator" is overdue.',
      read: false,
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    },
  ]);

  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_FILTERS);
  const [savedViews, setSavedViews] = useState<SavedFilterView[]>([]);
  const [swimlanesByAssignee, setSwimlanesByAssignee] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [standupOpen, setStandupOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<ProjectInvite | null>(null);
  const [myProjectTasksMap, setMyProjectTasksMap] = useState<Record<string, TaskItem[]>>({});
  const [myProjectColumnsMap, setMyProjectColumnsMap] = useState<Record<string, BoardColumn[]>>({});

  const showSample = profile?.showSampleProject ?? true;

  // Load saved filter views & first-login guided tour state
  useEffect(() => {
    const key = `taskora_saved_views_${user?.uid || 'guest'}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedFilterView[];
        if (Array.isArray(parsed)) setSavedViews(parsed);
      } else {
        setSavedViews([]);
      }
    } catch {
      setSavedViews([]);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!authReady || !user || !isVerified) return;
    const tourKey = `taskora_tour_seen_${user.uid}`;
    try {
      if (!localStorage.getItem(tourKey)) {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [authReady, user, isVerified]);

  const retrySync = useCallback(() => {
    setProjectsError(null);
    setBoardError(null);
    setSyncNonce((n) => n + 1);
  }, []);

  // Check URL for ?invite=projectId:inviteId
  useEffect(() => {
    if (!authReady || !user || !isVerified) return;
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get('invite');
    if (!inviteToken || !inviteToken.includes(':')) return;
    const [projId, invId] = inviteToken.split(':');
    void (async () => {
      const inv = await getInviteDetails(projId, invId);
      if (inv && inv.status === 'pending') {
        if (typeof inv.expiresAtMs === 'number' && inv.expiresAtMs <= Date.now()) {
          pushToast({
            type: 'warning',
            title: 'Invite link expired',
            description: 'Ask a project admin to generate a fresh invite link.',
          });
          const url = new URL(window.location.href);
          url.searchParams.delete('invite');
          window.history.replaceState({}, '', url.toString());
          return;
        }
        setPendingInvite(inv);
      }
    })();
  }, [authReady, user, isVerified, pushToast]);

  // Subscribe to user's Firestore projects & notifications
  useEffect(() => {
    if (!authReady || !user) {
      setFirestoreProjects([]);
      setFsNotifications([]);
      setProjectsError(null);
      setLoadingProjects(false);
      return;
    }

    setLoadingProjects(true);
    setProjectsError(null);
    const unsubProj = subscribeUserProjects(
      user.uid,
      (list) => {
        setFirestoreProjects(list);
        setProjectsError(null);
        setLoadingProjects(false);
      },
      (err) => {
        setProjectsError(getFriendlyFirestoreError(err));
        setLoadingProjects(false);
      }
    );
    const unsubNotif = subscribeUserNotifications(user.uid, setFsNotifications);

    return () => {
      unsubProj();
      unsubNotif();
    };
  }, [authReady, user, syncNonce]);

  // Subscribe to tasks & columns across all live projects for "My Tasks"
  useEffect(() => {
    if (!authReady || !user || firestoreProjects.length === 0) {
      setMyProjectTasksMap({});
      setMyProjectColumnsMap({});
      return;
    }
    const taskUnsubs = firestoreProjects.slice(0, 10).map((proj) =>
      subscribeProjectTasks(proj.id, (list) => {
        setMyProjectTasksMap((prev) => ({ ...prev, [proj.id]: list }));
      })
    );
    const colUnsubs = firestoreProjects.slice(0, 10).map((proj) =>
      subscribeProjectColumns(proj.id, (cols) => {
        setMyProjectColumnsMap((prev) => ({ ...prev, [proj.id]: cols }));
      })
    );
    return () => {
      taskUnsubs.forEach((u) => u());
      colUnsubs.forEach((u) => u());
    };
  }, [authReady, user, firestoreProjects, syncNonce]);

  const projects = useMemo(() => {
    const list = [...firestoreProjects];
    if (showSample) {
      list.push(sampleState.project);
    }
    return list;
  }, [firestoreProjects, showSample, sampleState.project]);

  // Auto-select first available project
  useEffect(() => {
    if (projects.length === 0) {
      setActiveProjectId(null);
      return;
    }
    if (!activeProjectId || !projects.some((p) => p.id === activeProjectId)) {
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const isSampleActive = activeProject?.id === SAMPLE_PROJECT_ID;

  // Subscribe to active Firestore project's columns, tasks, activity, presence, invites
  useEffect(() => {
    if (!authReady || !user || !activeProjectId || activeProjectId === SAMPLE_PROJECT_ID) {
      setFsColumns([]);
      setFsTasks([]);
      setFsActivity([]);
      setFsPresence([]);
      setFsInvites([]);
      setBoardError(null);
      setLoadingBoard(false);
      return;
    }

    setLoadingBoard(true);
    setBoardError(null);
    const unsubCols = subscribeProjectColumns(
      activeProjectId,
      (cols) => {
        setFsColumns(cols);
        setBoardError(null);
        setLoadingBoard(false);
      },
      (err) => {
        setBoardError(getFriendlyFirestoreError(err));
        setLoadingBoard(false);
      }
    );
    const unsubTasks = subscribeProjectTasks(
      activeProjectId,
      (list) => {
        setFsTasks(list);
      },
      (err) => {
        setBoardError(getFriendlyFirestoreError(err));
      }
    );
    const unsubActivity = subscribeProjectActivity(activeProjectId, setFsActivity);
    const unsubPresence = subscribeProjectPresence(activeProjectId, setFsPresence);

    const role = activeProject?.members[user.uid];
    let unsubInvites: () => void = () => {};
    if (role === 'Owner' || role === 'Admin') {
      unsubInvites = subscribeProjectInvites(activeProjectId, setFsInvites);
    } else {
      setFsInvites([]);
    }

    return () => {
      unsubCols();
      unsubTasks();
      unsubActivity();
      unsubPresence();
      unsubInvites();
    };
  }, [authReady, user, activeProjectId, activeProject?.members, syncNonce]);

  // Live board presence heartbeat
  useEffect(() => {
    if (!authReady || !user || !isVerified || !activeProjectId || activeProjectId === SAMPLE_PROJECT_ID) {
      return;
    }
    const uid = user.uid;
    const displayName = profile?.displayName || user.displayName || 'Teammate';
    const photoURL = profile?.photoURL || user.photoURL || undefined;

    const ping = () => {
      if (document.visibilityState === 'visible') {
        void upsertBoardPresence(activeProjectId, uid, displayName, photoURL);
      }
    };
    ping();
    const timer = window.setInterval(ping, 25000);
    return () => {
      window.clearInterval(timer);
      void removeBoardPresence(activeProjectId, uid);
    };
  }, [authReady, user, isVerified, activeProjectId, profile?.displayName, profile?.photoURL]);

  const columns = useMemo(() => {
    const raw = isSampleActive ? sampleState.columns : fsColumns;
    return [...raw].sort((a, b) => a.order - b.order);
  }, [isSampleActive, sampleState.columns, fsColumns]);

  const tasks = useMemo(() => {
    const raw = isSampleActive ? sampleState.tasks : fsTasks;
    return [...raw].sort((a, b) => a.order - b.order);
  }, [isSampleActive, sampleState.tasks, fsTasks]);

  // Keep project taskCounts synchronized when tasks change on live project
  useEffect(() => {
    if (!activeProject || isSampleActive || !user || !isVerified) return;
    const role = activeProject.members[user.uid];
    if (role === 'Viewer') return;
    const doneColIds = new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id));
    const total = tasks.length;
    const completed = tasks.filter((t) => doneColIds.has(t.columnId)).length;
    const inProgress = tasks.filter((t) => {
      const col = columns.find((c) => c.id === t.columnId);
      return col && !col.isDoneColumn && col.title.toLowerCase().includes('progress');
    }).length;
    const overdue = tasks.filter((t) => isTaskOverdue(t.dueDate, doneColIds.has(t.columnId))).length;

    const cur = activeProject.taskCounts;
    if (
      cur.total !== total ||
      cur.completed !== completed ||
      cur.inProgress !== inProgress ||
      cur.overdue !== overdue
    ) {
      void syncProjectTaskCounts(activeProject.id, { total, completed, inProgress, overdue });
    }
  }, [activeProject, isSampleActive, user, isVerified, columns, tasks]);

  const allMyTasks = useMemo(() => {
    const combined: TaskItem[] = [];
    Object.values(myProjectTasksMap).forEach((list) => combined.push(...list));
    if (showSample) {
      combined.push(...sampleState.tasks);
    }
    if (!user) return combined;
    return combined.filter((t) => t.assignees.includes(user.uid) || t.creatorId === user.uid);
  }, [myProjectTasksMap, showSample, sampleState.tasks, user]);

  // Consecutive days streak with at least 1 completed task
  const completionStreakDays = useMemo(() => {
    const completedDates = new Set<string>();
    const pool = [...allMyTasks, ...(showSample ? sampleState.tasks : [])];
    pool.forEach((t) => {
      if (t.completedAt) {
        completedDates.add(t.completedAt.slice(0, 10));
      }
    });
    if (completedDates.size === 0) return 0;

    let streak = 0;
    const cursor = startOfDay(new Date());
    const todayStr = cursor.toISOString().slice(0, 10);
    if (!completedDates.has(todayStr)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (completedDates.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [allMyTasks, showSample, sampleState.tasks]);

  const activity = isSampleActive ? sampleState.activity : fsActivity;

  const notifications = useMemo(() => {
    const list = [...fsNotifications];
    if (showSample) {
      list.push(...sampleNotifications);
    }
    return list;
  }, [fsNotifications, showSample, sampleNotifications]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const presenceViewers = useMemo(() => {
    if (isSampleActive) {
      return Object.values(sampleState.project.memberProfiles)
        .slice(0, 4)
        .map((m) => ({ uid: m.uid, displayName: m.displayName, photoURL: m.photoURL }));
    }
    return fsPresence;
  }, [isSampleActive, sampleState.project.memberProfiles, fsPresence]);

  const currentUserRole: ProjectRole = useMemo(() => {
    if (!activeProject || !user) return 'Viewer';
    return activeProject.members[user.uid] || 'Viewer';
  }, [activeProject, user]);

  const canEditTasks = Boolean(
    activeProject &&
      (isSampleActive ||
        (isVerified &&
          (currentUserRole === 'Owner' || currentUserRole === 'Admin' || currentUserRole === 'Member')))
  );

  const canManageProject = Boolean(
    activeProject &&
      (isSampleActive ||
        (isVerified && (currentUserRole === 'Owner' || currentUserRole === 'Admin')))
  );

  const starredProjectIds = profile?.starredProjectIds || [];

  const toggleStarProject = async (projectId: string) => {
    const next = starredProjectIds.includes(projectId)
      ? starredProjectIds.filter((id) => id !== projectId)
      : [...starredProjectIds, projectId];
    await updateUserProfile({ starredProjectIds: next });
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const persistSavedViews = (next: SavedFilterView[]) => {
    setSavedViews(next);
    try {
      localStorage.setItem(`taskora_saved_views_${user?.uid || 'guest'}`, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const saveFilterView = (name: string) => {
    const clean = sanitizePlainText(name, 48);
    if (!clean) return;
    const next: SavedFilterView = {
      id: generateSafeId('view'),
      name: clean,
      filters: { ...filters },
    };
    persistSavedViews([next, ...savedViews].slice(0, 12));
    pushToast({ type: 'success', title: 'Filter view saved', description: clean });
  };

  const deleteFilterView = (viewId: string) => {
    persistSavedViews(savedViews.filter((v) => v.id !== viewId));
  };

  const applyFilterView = (view: SavedFilterView) => {
    setFilters({ ...view.filters });
    pushToast({ type: 'info', title: `Applied "${view.name}"` });
  };

  const requireVerifiedForLiveWrite = () => {
    if (!user) return false;
    if (!isVerified) {
      pushToast({
        type: 'warning',
        title: 'Verify your email first',
        description: 'Email verification is required to save changes to live projects.',
      });
      return false;
    }
    return true;
  };

  const createProject = async (input: {
    name: string;
    description: string;
    color: string;
    icon: string;
    deadline?: string;
  }) => {
    if (!user || !requireVerifiedForLiveWrite()) return null;
    const id = await createProjectWithDefaults({
      ownerUid: user.uid,
      ownerName: profile?.displayName || user.displayName || 'Owner',
      ownerPhoto: profile?.photoURL || user.photoURL || undefined,
      ...input,
    });
    setActiveProjectId(id);
    setWorkspaceView('project');
    pushToast({ type: 'success', title: 'Project created', description: input.name });
    return id;
  };

  const editProject = async (
    projectId: string,
    patch: Partial<
      Pick<
        Project,
        'name' | 'description' | 'color' | 'icon' | 'deadline' | 'archived' | 'members' | 'memberIds' | 'memberProfiles' | 'shareToken'
      >
    >
  ) => {
    if (projectId === SAMPLE_PROJECT_ID) {
      setSampleState((prev) => ({
        ...prev,
        project: { ...prev.project, ...patch },
      }));
      pushToast({ type: 'success', title: 'Sample project updated' });
      return;
    }
    if (!requireVerifiedForLiveWrite()) return;
    await updateProjectSettings(projectId, patch);
    pushToast({ type: 'success', title: 'Project updated' });
  };

  const deleteProject = async (projectId: string) => {
    if (projectId === SAMPLE_PROJECT_ID) {
      await updateUserProfile({ showSampleProject: false });
      setWorkspaceView('dashboard');
      pushToast({ type: 'info', title: 'Sample project hidden', description: 'Re-enable anytime in Settings.' });
      return;
    }
    if (!requireVerifiedForLiveWrite()) return;
    await deleteProjectDoc(projectId);
    setWorkspaceView('dashboard');
    pushToast({ type: 'info', title: 'Project deleted' });
  };

  const addColumn = async (title: string, wipLimit?: number) => {
    if (!activeProject || !canManageProject) return;
    const cleanTitle = sanitizePlainText(title, 60);
    if (!cleanTitle) return;
    const nextOrder = columns.length;
    if (isSampleActive) {
      const newCol: BoardColumn = {
        id: generateSafeId('col'),
        projectId: SAMPLE_PROJECT_ID,
        title: cleanTitle,
        order: nextOrder,
        wipLimit,
        isDoneColumn: cleanTitle.toLowerCase() === 'done',
      };
      setSampleState((prev) => ({ ...prev, columns: [...prev.columns, newCol] }));
      return;
    }
    await createBoardColumn(activeProject.id, cleanTitle, nextOrder, wipLimit, false);
    pushToast({ type: 'success', title: 'Column added', description: cleanTitle });
  };

  const updateColumn = async (
    columnId: string,
    patch: Partial<Pick<BoardColumn, 'title' | 'order' | 'wipLimit' | 'isDoneColumn'>>
  ) => {
    if (!activeProject || !canManageProject) return;
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        columns: prev.columns.map((c) => (c.id === columnId ? { ...c, ...patch } : c)),
      }));
      return;
    }
    await updateBoardColumn(activeProject.id, columnId, patch);
  };

  const deleteColumn = async (columnId: string) => {
    if (!activeProject || !canManageProject) return;
    if (columns.length <= 1) {
      pushToast({ type: 'warning', title: 'Keep at least one column' });
      return;
    }
    if (isSampleActive) {
      const fallback = columns.find((c) => c.id !== columnId)!;
      setSampleState((prev) => ({
        ...prev,
        columns: prev.columns.filter((c) => c.id !== columnId),
        tasks: prev.tasks.map((t) =>
          t.columnId === columnId ? { ...t, columnId: fallback.id, status: fallback.title } : t
        ),
      }));
      return;
    }
    const fallback = columns.find((c) => c.id !== columnId);
    if (fallback) {
      const affected = tasks.filter((t) => t.columnId === columnId);
      if (affected.length) {
        await batchReorderTasks(
          activeProject.id,
          affected.map((t, idx) => ({
            taskId: t.id,
            columnId: fallback.id,
            status: fallback.title,
            order: idx,
          }))
        );
      }
    }
    await deleteBoardColumn(activeProject.id, columnId);
    pushToast({ type: 'info', title: 'Column removed' });
  };

  const spawnRecurringCopy = useCallback(
    async (completedTask: TaskItem, projectCols: BoardColumn[], projectId: string) => {
      if (!completedTask.recurrence || completedTask.recurrence === 'none') return;
      const targetCol =
        projectCols.find((c) => !c.isDoneColumn && c.title.toLowerCase().includes('to do')) ||
        projectCols.find((c) => !c.isDoneColumn) ||
        projectCols[0];
      if (!targetCol) return;

      const nextDue = computeNextRecurrenceDate(completedTask.dueDate, completedTask.recurrence);
      const nextSubtasks = completedTask.subtasks.map((s) => ({ ...s, completed: false }));
      const actorName = profile?.displayName || user?.displayName || 'You';
      const actorPhoto = profile?.photoURL || user?.photoURL || undefined;
      const actorUid = user?.uid || 'sample_maya';

      const newTaskPayload: Omit<
        TaskItem,
        'id' | 'projectId' | 'creatorId' | 'commentCount' | 'createdAt' | 'updatedAt'
      > = {
        columnId: targetCol.id,
        status: targetCol.title,
        title: completedTask.title,
        description: completedTask.description,
        priority: completedTask.priority,
        order: 0,
        assignees: completedTask.assignees,
        labels: completedTask.labels,
        startDate: addDaysIso(0),
        dueDate: nextDue,
        subtasks: nextSubtasks,
        estimatedMinutes: completedTask.estimatedMinutes,
        attachmentCount: completedTask.attachments?.length || 0,
        attachments: completedTask.attachments,
        coverColor: completedTask.coverColor,
        recurrence: completedTask.recurrence,
        trackedSeconds: 0,
      };

      if (projectId === SAMPLE_PROJECT_ID) {
        const nextTask: TaskItem = {
          ...newTaskPayload,
          id: generateSafeId('st'),
          projectId: SAMPLE_PROJECT_ID,
          creatorId: actorUid,
          commentCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setSampleState((prev) => ({
          ...prev,
          tasks: [nextTask, ...prev.tasks],
        }));
      } else {
        await createTaskDoc({
          projectId,
          creatorId: actorUid,
          creatorName: actorName,
          creatorPhoto: actorPhoto,
          task: newTaskPayload,
        });
      }

      pushToast({
        type: 'info',
        title: `Scheduled next ${completedTask.recurrence} task`,
        description: `${completedTask.title} · due ${nextDue}`,
      });
    },
    [profile?.displayName, profile?.photoURL, user?.displayName, user?.photoURL, user?.uid, pushToast]
  );

  const createTask = async (
    taskInput: Omit<TaskItem, 'id' | 'projectId' | 'creatorId' | 'commentCount' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!activeProject || !canEditTasks) return;
    const actorName = profile?.displayName || user?.displayName || 'You';
    const actorPhoto = profile?.photoURL || user?.photoURL || undefined;
    const actorUid = user?.uid || 'sample_maya';

    if (isSampleActive) {
      const newTask: TaskItem = {
        ...taskInput,
        id: generateSafeId('st'),
        projectId: SAMPLE_PROJECT_ID,
        creatorId: actorUid,
        commentCount: 0,
        attachmentCount: taskInput.attachments?.length || 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSampleState((prev) => ({
        ...prev,
        tasks: [...prev.tasks, newTask],
        activity: [
          {
            id: generateSafeId('sa'),
            projectId: SAMPLE_PROJECT_ID,
            taskId: newTask.id,
            actorId: actorUid,
            actorName,
            actorPhoto,
            action: 'Created task',
            details: newTask.title,
            createdAt: new Date().toISOString(),
          },
          ...prev.activity,
        ],
      }));
      pushToast({ type: 'success', title: 'Task added', description: newTask.title });
      return;
    }

    await createTaskDoc({
      projectId: activeProject.id,
      creatorId: actorUid,
      creatorName: actorName,
      creatorPhoto: actorPhoto,
      task: taskInput,
    });
    pushToast({ type: 'success', title: 'Task created', description: taskInput.title });
  };

  const updateTask = async (taskId: string, patch: Partial<TaskItem>, logLabel?: string) => {
    if (!activeProject || !canEditTasks) return;
    const existingTask = tasks.find((t) => t.id === taskId);
    if (!existingTask) return;

    const actorName = profile?.displayName || user?.displayName || 'You';
    const actorPhoto = profile?.photoURL || user?.photoURL || undefined;
    const actorUid = user?.uid || 'sample_maya';

    const targetCol = patch.columnId ? columns.find((c) => c.id === patch.columnId) : undefined;
    const movingIntoDone = Boolean(targetCol?.isDoneColumn && existingTask.columnId !== targetCol.id);
    if (movingIntoDone) {
      patch.completedAt = new Date().toISOString().slice(0, 10);
      fireDoneConfetti();
    }

    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
        ),
        activity: logLabel
          ? [
              {
                id: generateSafeId('sa'),
                projectId: SAMPLE_PROJECT_ID,
                taskId,
                actorId: actorUid,
                actorName,
                actorPhoto,
                action: logLabel,
                details: patch.title || existingTask.title,
                createdAt: new Date().toISOString(),
              },
              ...prev.activity,
            ]
          : prev.activity,
      }));
    } else {
      const newlyAssignedUids = patch.assignees
        ? patch.assignees.filter((uid) => !existingTask.assignees.includes(uid))
        : undefined;

      await updateTaskDoc({
        projectId: activeProject.id,
        taskId,
        actorId: actorUid,
        actorName,
        actorPhoto,
        patch,
        activityAction: logLabel,
        activityDetails: patch.title || existingTask.title,
        newlyAssignedUids,
      });
    }

    if (movingIntoDone && existingTask.recurrence && existingTask.recurrence !== 'none') {
      await spawnRecurringCopy({ ...existingTask, ...patch }, columns, activeProject.id);
    }
  };

  const completeTaskByProject = async (projectId: string, taskId: string) => {
    const targetCols =
      projectId === SAMPLE_PROJECT_ID
        ? sampleState.columns
        : myProjectColumnsMap[projectId] || (projectId === activeProjectId ? columns : []);
    const doneCol =
      targetCols.find((c) => c.isDoneColumn) ||
      targetCols.find((c) => c.title.toLowerCase() === 'done');
    if (!doneCol) {
      pushToast({
        type: 'warning',
        title: 'Open project to complete',
        description: 'Done column is still loading for this project.',
      });
      return;
    }

    const pool =
      projectId === SAMPLE_PROJECT_ID
        ? sampleState.tasks
        : myProjectTasksMap[projectId] || (projectId === activeProjectId ? tasks : []);
    const targetTask = pool.find((t) => t.id === taskId);
    if (!targetTask) return;

    const completedAt = new Date().toISOString().slice(0, 10);
    fireDoneConfetti();

    if (projectId === SAMPLE_PROJECT_ID) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, columnId: doneCol.id, status: doneCol.title, completedAt, updatedAt: new Date().toISOString() }
            : t
        ),
      }));
    } else {
      if (!user || !requireVerifiedForLiveWrite()) return;
      const proj = projects.find((p) => p.id === projectId);
      const role = proj?.members[user.uid];
      if (role === 'Viewer') {
        pushToast({ type: 'warning', title: 'Read-only access', description: 'Viewers cannot modify tasks.' });
        return;
      }
      await updateTaskDoc({
        projectId,
        taskId,
        actorId: user.uid,
        actorName: profile?.displayName || user.displayName || 'You',
        actorPhoto: profile?.photoURL || user.photoURL || undefined,
        patch: { columnId: doneCol.id, status: doneCol.title, completedAt },
        activityAction: 'Completed task',
        activityDetails: targetTask.title,
      });
    }

    if (targetTask.recurrence && targetTask.recurrence !== 'none') {
      await spawnRecurringCopy(targetTask, targetCols, projectId);
    }
  };

  const moveTask = async (taskId: string, targetColumnId: string, targetOrder?: number) => {
    if (!activeProject || !canEditTasks) return;
    const moving = tasks.find((t) => t.id === taskId);
    const targetCol = columns.find((c) => c.id === targetColumnId);
    if (!moving || !targetCol) return;

    const movingIntoDone = targetCol.isDoneColumn && moving.columnId !== targetCol.id;
    if (movingIntoDone) {
      fireDoneConfetti();
    }

    const destTasks = tasks
      .filter((t) => t.columnId === targetColumnId && t.id !== taskId)
      .sort((a, b) => a.order - b.order);

    const insertIdx =
      typeof targetOrder === 'number'
        ? Math.max(0, Math.min(targetOrder, destTasks.length))
        : destTasks.length;

    const completedAt = movingIntoDone
      ? new Date().toISOString().slice(0, 10)
      : moving.completedAt;

    const updatedMoving: TaskItem = {
      ...moving,
      columnId: targetColumnId,
      status: targetCol.title,
      completedAt,
      updatedAt: new Date().toISOString(),
    };

    destTasks.splice(insertIdx, 0, updatedMoving);
    const reordered = destTasks.map((t, idx) => ({ ...t, order: idx }));

    const actorName = profile?.displayName || user?.displayName || 'You';
    const actorPhoto = profile?.photoURL || user?.photoURL || undefined;
    const actorUid = user?.uid || 'sample_maya';

    if (isSampleActive) {
      const reorderMap = new Map(reordered.map((t) => [t.id, t]));
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => reorderMap.get(t.id) || t),
        activity:
          moving.columnId !== targetColumnId
            ? [
                {
                  id: generateSafeId('sa'),
                  projectId: SAMPLE_PROJECT_ID,
                  taskId,
                  actorId: actorUid,
                  actorName,
                  actorPhoto,
                  action: `Moved task to ${targetCol.title}`,
                  details: moving.title,
                  createdAt: new Date().toISOString(),
                },
                ...prev.activity,
              ]
            : prev.activity,
      }));
    } else {
      await batchReorderTasks(
        activeProject.id,
        reordered.map((t) => ({
          taskId: t.id,
          columnId: targetColumnId,
          status: targetCol.title,
          order: t.order,
          completedAt: t.id === taskId ? completedAt : undefined,
        }))
      );

      if (moving.columnId !== targetColumnId) {
        await logProjectActivity({
          projectId: activeProject.id,
          taskId,
          actorId: actorUid,
          actorName,
          actorPhoto,
          action: `Moved task to ${targetCol.title}`,
          details: moving.title,
        });
      }
    }

    if (movingIntoDone && moving.recurrence && moving.recurrence !== 'none') {
      await spawnRecurringCopy(moving, columns, activeProject.id);
    }
  };

  const toggleTaskTimer = async (taskId: string) => {
    if (!activeProject || !canEditTasks) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (task.timerRunningSince) {
      const startedMs = new Date(task.timerRunningSince).getTime();
      const elapsedSec = Number.isNaN(startedMs)
        ? 0
        : Math.max(1, Math.round((Date.now() - startedMs) / 1000));
      const nextTotal = (task.trackedSeconds || 0) + elapsedSec;
      await updateTask(taskId, {
        trackedSeconds: nextTotal,
        timerRunningSince: '',
      });
      pushToast({ type: 'info', title: 'Timer paused', description: task.title });
    } else {
      await updateTask(taskId, {
        timerRunningSince: new Date().toISOString(),
      });
      pushToast({ type: 'success', title: 'Timer started', description: task.title });
    }
  };

  const bulkMoveTasks = async (taskIds: string[], targetColumnId: string) => {
    if (!activeProject || !canEditTasks || taskIds.length === 0) return;
    const col = columns.find((c) => c.id === targetColumnId);
    if (!col) return;
    const idSet = new Set(taskIds);
    const completedAt = col.isDoneColumn ? new Date().toISOString().slice(0, 10) : undefined;
    if (col.isDoneColumn) fireDoneConfetti();

    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          idSet.has(t.id)
            ? {
                ...t,
                columnId: col.id,
                status: col.title,
                completedAt: completedAt ?? t.completedAt,
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
      }));
    } else {
      await batchUpdateTasksDoc(activeProject.id, taskIds, {
        columnId: col.id,
        status: col.title,
        ...(completedAt ? { completedAt } : {}),
      });
    }
    pushToast({ type: 'success', title: `Moved ${taskIds.length} tasks to ${col.title}` });
  };

  const bulkUpdatePriority = async (taskIds: string[], priority: TaskPriority) => {
    if (!activeProject || !canEditTasks || taskIds.length === 0) return;
    const idSet = new Set(taskIds);
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (idSet.has(t.id) ? { ...t, priority } : t)),
      }));
    } else {
      await batchUpdateTasksDoc(activeProject.id, taskIds, { priority });
    }
    pushToast({ type: 'success', title: `Updated ${taskIds.length} tasks to ${priority}` });
  };

  const bulkAssignMember = async (taskIds: string[], assigneeUid: string) => {
    if (!activeProject || !canEditTasks || taskIds.length === 0) return;
    const idSet = new Set(taskIds);
    const assigneeName = activeProject.memberProfiles[assigneeUid]?.displayName || 'Teammate';
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (idSet.has(t.id) ? { ...t, assignees: [assigneeUid] } : t)),
      }));
    } else {
      await batchUpdateTasksDoc(activeProject.id, taskIds, { assignees: [assigneeUid] });
    }
    pushToast({ type: 'success', title: `Assigned ${taskIds.length} tasks to ${assigneeName}` });
  };

  const bulkDeleteTasks = async (taskIds: string[]) => {
    if (!activeProject || !canEditTasks || taskIds.length === 0) return;
    const idSet = new Set(taskIds);
    const snapshot = tasks.filter((t) => idSet.has(t.id));
    if (selectedTaskId && idSet.has(selectedTaskId)) setSelectedTaskId(null);

    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => !idSet.has(t.id)),
      }));
      pushToast({
        type: 'info',
        title: `Deleted ${snapshot.length} tasks`,
        actionLabel: 'Undo',
        onAction: () => {
          setSampleState((prev) => ({
            ...prev,
            tasks: [...prev.tasks, ...snapshot].sort((a, b) => a.order - b.order),
          }));
        },
      });
      return;
    }

    await batchDeleteTasksDoc(activeProject.id, taskIds);
    pushToast({ type: 'info', title: `Deleted ${taskIds.length} tasks` });
  };

  const deleteTask = async (taskId: string) => {
    if (!activeProject || !canEditTasks) return;
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const targetProjectId = activeProject.id;
    const snapshotComments = isSampleActive ? sampleState.comments[taskId] || [] : [];

    if (selectedTaskId === taskId) setSelectedTaskId(null);
    if (focusTaskId === taskId) setFocusTaskId(null);

    const handleUndoDelete = async () => {
      if (targetProjectId === SAMPLE_PROJECT_ID) {
        setSampleState((prev) => {
          if (prev.tasks.some((t) => t.id === target.id)) return prev;
          return {
            ...prev,
            tasks: [...prev.tasks, target].sort((a, b) => a.order - b.order),
            comments:
              snapshotComments.length > 0
                ? { ...prev.comments, [target.id]: snapshotComments }
                : prev.comments,
          };
        });
        pushToast({ type: 'success', title: 'Task restored', description: target.title });
        return;
      }

      if (!user) return;
      await createTaskDoc({
        projectId: targetProjectId,
        creatorId: target.creatorId || user.uid,
        creatorName: profile?.displayName || user.displayName || 'You',
        creatorPhoto: profile?.photoURL || user.photoURL || undefined,
        task: {
          columnId: target.columnId,
          status: target.status,
          title: target.title,
          description: target.description,
          priority: target.priority,
          order: target.order,
          assignees: target.assignees,
          labels: target.labels,
          startDate: target.startDate,
          dueDate: target.dueDate,
          subtasks: target.subtasks,
          estimatedMinutes: target.estimatedMinutes,
          attachmentCount: target.attachments?.length || 0,
          attachments: target.attachments,
          coverColor: target.coverColor,
          recurrence: target.recurrence,
          blockedBy: target.blockedBy,
          trackedSeconds: target.trackedSeconds,
          completedAt: target.completedAt,
        },
      });
      pushToast({ type: 'success', title: 'Task restored', description: target.title });
    };

    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      pushToast({
        type: 'info',
        title: 'Task deleted',
        description: target.title,
        actionLabel: 'Undo',
        onAction: handleUndoDelete,
      });
      return;
    }

    await deleteTaskDoc(
      activeProject.id,
      taskId,
      {
        uid: user!.uid,
        displayName: profile?.displayName || user?.displayName || 'You',
        photoURL: profile?.photoURL || user?.photoURL || undefined,
      },
      target.title
    );
    pushToast({
      type: 'info',
      title: 'Task deleted',
      description: target.title,
      actionLabel: 'Undo',
      onAction: handleUndoDelete,
    });
  };

  const subscribeCommentsForTask = useCallback(
    (taskId: string, cb: (comments: TaskComment[]) => void) => {
      if (!activeProject) return () => {};
      if (isSampleActive) {
        cb(sampleState.comments[taskId] || []);
        return () => {};
      }
      return subscribeTaskComments(activeProject.id, taskId, cb);
    },
    [activeProject, isSampleActive, sampleState.comments]
  );

  const addComment = async (taskId: string, body: string, mentions: string[]) => {
    if (!activeProject || !canEditTasks) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const actorUid = user?.uid || 'sample_maya';
    const actorName = profile?.displayName || user?.displayName || 'You';
    const actorPhoto = profile?.photoURL || user?.photoURL || undefined;

    if (isSampleActive) {
      const newComment: TaskComment = {
        id: generateSafeId('sc'),
        projectId: SAMPLE_PROJECT_ID,
        taskId,
        authorId: actorUid,
        authorName: actorName,
        authorPhoto: actorPhoto,
        body,
        mentions,
        reactions: {},
        edited: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSampleState((prev) => ({
        ...prev,
        comments: {
          ...prev.comments,
          [taskId]: [...(prev.comments[taskId] || []), newComment],
        },
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, commentCount: t.commentCount + 1 } : t
        ),
      }));
      return;
    }

    const recipients = Array.from(new Set([task.creatorId, ...task.assignees]));
    await addTaskComment({
      projectId: activeProject.id,
      taskId,
      taskTitle: task.title,
      taskCreatorAndAssignees: recipients,
      authorId: actorUid,
      authorName: actorName,
      authorPhoto: actorPhoto,
      body,
      mentions,
    });
  };

  const editComment = async (taskId: string, commentId: string, body: string, mentions: string[]) => {
    if (!activeProject || !canEditTasks) return;
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        comments: {
          ...prev.comments,
          [taskId]: (prev.comments[taskId] || []).map((c) =>
            c.id === commentId ? { ...c, body, mentions, edited: true, updatedAt: new Date().toISOString() } : c
          ),
        },
      }));
      return;
    }
    await editTaskComment(activeProject.id, taskId, commentId, body, mentions);
  };

  const toggleReaction = async (taskId: string, commentId: string, emoji: string) => {
    if (!activeProject || !canEditTasks) return;
    const uid = user?.uid || 'sample_maya';
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        comments: {
          ...prev.comments,
          [taskId]: (prev.comments[taskId] || []).map((c) => {
            if (c.id !== commentId) return c;
            const current = c.reactions[emoji] || [];
            const nextList = current.includes(uid)
              ? current.filter((u) => u !== uid)
              : [...current, uid];
            return { ...c, reactions: { ...c.reactions, [emoji]: nextList } };
          }),
        },
      }));
    }
  };

  const deleteComment = async (taskId: string, commentId: string) => {
    if (!activeProject || !canEditTasks) return;
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        comments: {
          ...prev.comments,
          [taskId]: (prev.comments[taskId] || []).filter((c) => c.id !== commentId),
        },
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, commentCount: Math.max(0, t.commentCount - 1) } : t
        ),
      }));
      return;
    }
    await deleteTaskComment(activeProject.id, taskId, commentId);
  };

  const createInvite = async (
    invitedEmail: string,
    role: 'Admin' | 'Member' | 'Viewer',
    expiresInHours: number | null = 168
  ) => {
    if (!activeProject || !canManageProject) return null;
    if (isSampleActive) {
      pushToast({
        type: 'info',
        title: 'Sample mode invite simulated',
        description: 'Create a real project to generate shareable invite links.',
      });
      return `${window.location.origin}/?invite=sample:demo`;
    }
    if (!requireVerifiedForLiveWrite()) return null;
    const inviteId = await createProjectInvite({
      projectId: activeProject.id,
      projectName: activeProject.name,
      invitedEmail,
      role,
      invitedBy: user!.uid,
      invitedByName: profile?.displayName || user?.displayName || 'Admin',
      expiresInHours,
    });
    const link = `${window.location.origin}/?invite=${activeProject.id}:${inviteId}`;
    pushToast({ type: 'success', title: 'Invite created', description: invitedEmail || 'Shareable link ready' });
    return link;
  };

  const revokeInvite = async (inviteId: string) => {
    if (!activeProject || !canManageProject || isSampleActive) return;
    await revokeProjectInvite(activeProject.id, inviteId);
    pushToast({ type: 'info', title: 'Invite revoked' });
  };

  const acceptPendingInvite = async () => {
    if (!pendingInvite || !user || !isVerified) return;
    await acceptProjectInvite({
      projectId: pendingInvite.projectId,
      invite: pendingInvite,
      uid: user.uid,
      displayName: profile?.displayName || user.displayName || 'Teammate',
      photoURL: profile?.photoURL || user.photoURL || undefined,
    });
    setActiveProjectId(pendingInvite.projectId);
    setWorkspaceView('project');
    setPendingInvite(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.toString());
    pushToast({ type: 'success', title: `Joined ${pendingInvite.projectName}` });
  };

  const dismissPendingInvite = () => {
    setPendingInvite(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.toString());
  };

  const markRead = async (notificationId: string) => {
    if (notificationId.startsWith('sn_')) {
      setSampleNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      return;
    }
    if (!user) return;
    await markNotificationRead(user.uid, notificationId);
  };

  const markAllRead = async () => {
    setSampleNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!user) return;
    const unreadIds = fsNotifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length) {
      await markAllNotificationsRead(user.uid, unreadIds);
    }
  };

  const openNotificationTarget = (n: AppNotification) => {
    void markRead(n.id);
    if (n.projectId) {
      setActiveProjectId(n.projectId);
      setWorkspaceView('project');
    }
    if (n.taskId) {
      setSelectedTaskId(n.taskId);
    }
  };

  const enableShareBoard = async (): Promise<string | null> => {
    if (!activeProject || !canManageProject) return null;
    if (isSampleActive) {
      const token = activeProject.shareToken || generateSafeId('share');
      setSampleState((prev) => ({
        ...prev,
        project: { ...prev.project, shareToken: token },
      }));
      pushToast({
        type: 'info',
        title: 'Sample board share simulated',
        description: 'Create a live project to publish a public read-only board link.',
      });
      return `${window.location.origin}/?share=sample-demo`;
    }
    if (!user || !requireVerifiedForLiveWrite()) return null;
    const token = activeProject.shareToken || `${generateSafeId('share')}${Math.random().toString(36).slice(2, 8)}`;
    const isNew = !activeProject.shareToken;
    await publishSharedBoardSnapshot({
      token,
      project: activeProject,
      columns,
      tasks,
      actorUid: user.uid,
      isNew,
    });
    if (isNew) {
      await updateProjectSettings(activeProject.id, { shareToken: token });
    }
    pushToast({ type: 'success', title: 'Read-only board link published' });
    return `${window.location.origin}/?share=${token}`;
  };

  const disableShareBoard = async () => {
    if (!activeProject || !canManageProject || !activeProject.shareToken) return;
    if (isSampleActive) {
      setSampleState((prev) => ({
        ...prev,
        project: { ...prev.project, shareToken: undefined },
      }));
      return;
    }
    if (!requireVerifiedForLiveWrite()) return;
    await disableSharedBoardSnapshot(activeProject.shareToken);
    await updateProjectSettings(activeProject.id, { shareToken: '' });
    pushToast({ type: 'info', title: 'Read-only share link disabled' });
  };

  const smartAddTask = async (promptText: string): Promise<boolean> => {
    if (!activeProject || !canEditTasks || !promptText.trim()) return false;
    const membersList = Object.values(activeProject.memberProfiles);
    const resp = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'smart-add',
        prompt: promptText.trim(),
        todayIso: addDaysIso(0),
        members: membersList.map((m) => ({ uid: m.uid, displayName: m.displayName })),
      }),
    });
    const data = (await resp.json()) as {
      error?: string;
      task?: {
        title: string;
        description?: string;
        priority?: TaskPriority;
        dueDate?: string;
        assigneeNames?: string[];
        labels?: string[];
        estimatedMinutes?: number;
      };
    };
    if (!resp.ok || !data.task) {
      throw new Error(data.error || 'Could not parse task with AI.');
    }

    const parsed = data.task;
    const matchedAssignees: string[] = [];
    (parsed.assigneeNames || []).forEach((name) => {
      const lower = name.trim().toLowerCase();
      const found = membersList.find(
        (m) =>
          m.displayName.toLowerCase() === lower ||
          m.displayName.toLowerCase().startsWith(lower) ||
          m.displayName.toLowerCase().includes(lower)
      );
      if (found && !matchedAssignees.includes(found.uid)) {
        matchedAssignees.push(found.uid);
      }
    });

    const targetCol = columns[1] || columns[0];
    if (!targetCol) return false;

    await createTask({
      columnId: targetCol.id,
      status: targetCol.title,
      title: parsed.title,
      description: parsed.description || '',
      priority: parsed.priority || 'Medium',
      order: tasks.filter((t) => t.columnId === targetCol.id).length,
      assignees: matchedAssignees,
      labels: parsed.labels || [],
      startDate: addDaysIso(0),
      dueDate: parsed.dueDate || undefined,
      subtasks: [],
      estimatedMinutes: parsed.estimatedMinutes,
      attachmentCount: 0,
    });
    return true;
  };

  const generateWeeklySummary = async (): Promise<string> => {
    const projectName = activeProject?.name || 'All Projects';
    const doneColIds = new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id));
    const completedTasks = tasks.filter((t) => doneColIds.has(t.columnId));
    const overdueTasks = tasks.filter((t) => isTaskOverdue(t.dueDate, doneColIds.has(t.columnId)));
    const blockedTasks = tasks.filter(
      (t) =>
        !doneColIds.has(t.columnId) &&
        (t.blockedBy || []).some((depId) => {
          const dep = tasks.find((d) => d.id === depId);
          return dep && !doneColIds.has(dep.columnId);
        })
    );

    const resp = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'weekly-summary',
        projectName,
        stats: {
          total: tasks.length,
          completed: completedTasks.length,
          overdue: overdueTasks.length,
          blocked: blockedTasks.length,
        },
        recentCompletedTitles: completedTasks.slice(0, 6).map((t) => t.title),
        overdueTitles: overdueTasks.slice(0, 5).map((t) => t.title),
        blockedTitles: blockedTasks.slice(0, 5).map((t) => t.title),
      }),
    });

    const data = (await resp.json()) as { error?: string; summary?: string };
    if (!resp.ok || !data.summary) {
      throw new Error(data.error || 'Could not generate weekly summary.');
    }
    return data.summary;
  };

  return (
    <WorkspaceContext.Provider
      value={{
        projects,
        activeProject,
        activeProjectId,
        setActiveProjectId,
        workspaceView,
        setWorkspaceView,
        projectViewMode,
        setProjectViewMode,
        columns,
        tasks,
        allMyTasks,
        activity,
        notifications,
        unreadCount,
        presenceViewers,
        invites: fsInvites,
        filters,
        setFilters,
        resetFilters,
        savedViews,
        saveFilterView,
        deleteFilterView,
        applyFilterView,
        swimlanesByAssignee,
        setSwimlanesByAssignee,
        selectedTaskId,
        setSelectedTaskId,
        focusTaskId,
        setFocusTaskId,
        standupOpen,
        setStandupOpen,
        tourOpen,
        setTourOpen,
        loadingProjects,
        loadingBoard,
        projectsError,
        boardError,
        retrySync,
        currentUserRole,
        canEditTasks,
        canManageProject,
        starredProjectIds,
        completionStreakDays,
        toggleStarProject,
        createProject,
        editProject,
        deleteProject,
        addColumn,
        updateColumn,
        deleteColumn,
        createTask,
        updateTask,
        completeTaskByProject,
        moveTask,
        deleteTask,
        toggleTaskTimer,
        bulkMoveTasks,
        bulkUpdatePriority,
        bulkAssignMember,
        bulkDeleteTasks,
        subscribeCommentsForTask,
        addComment,
        editComment,
        toggleReaction,
        deleteComment,
        createInvite,
        revokeInvite,
        pendingInvite,
        acceptPendingInvite,
        dismissPendingInvite,
        markRead,
        markAllRead,
        openNotificationTarget,
        enableShareBoard,
        disableShareBoard,
        smartAddTask,
        generateWeeklySummary,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

export { toggleCommentReaction };
