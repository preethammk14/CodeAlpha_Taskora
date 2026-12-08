export type ThemeMode = 'dark' | 'light' | 'auto';
export type ProjectRole = 'Owner' | 'Admin' | 'Member' | 'Viewer';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type WorkspaceView = 'dashboard' | 'my-tasks' | 'project' | 'notifications' | 'settings';
export type ProjectViewMode = 'board' | 'list' | 'calendar' | 'timeline';

export interface NotificationPrefs {
  assigned: boolean;
  mentioned: boolean;
  comment: boolean;
  dueSoon: boolean;
  invited: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  theme: ThemeMode;
  showSampleProject: boolean;
  starredProjectIds?: string[];
  notificationPrefs?: NotificationPrefs;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: ProjectRole;
}

export interface ProjectTaskCounts {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  deadline?: string;
  ownerId: string;
  archived: boolean;
  members: Record<string, ProjectRole>;
  memberIds: string[];
  memberProfiles: Record<string, MemberProfile>;
  taskCounts: ProjectTaskCounts;
  shareToken?: string;
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BoardColumn {
  id: string;
  projectId: string;
  title: string;
  order: number;
  wipLimit?: number;
  isDoneColumn: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskAttachment {
  id: string;
  name: string;
  url: string;
  sizeLabel?: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  columnId: string;
  status: string;
  title: string;
  description: string;
  priority: TaskPriority;
  order: number;
  assignees: string[];
  labels: string[];
  startDate?: string;
  dueDate?: string;
  subtasks: Subtask[];
  estimatedMinutes?: number;
  commentCount: number;
  attachmentCount: number;
  attachments?: TaskAttachment[];
  coverColor?: string;
  recurrence?: TaskRecurrence;
  blockedBy?: string[];
  trackedSeconds?: number;
  timerRunningSince?: string;
  creatorId: string;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskComment {
  id: string;
  projectId: string;
  taskId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  body: string;
  mentions: string[];
  reactions: Record<string, string[]>; // emoji -> array of uids
  edited: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityEntry {
  id: string;
  projectId: string;
  taskId?: string;
  actorId: string;
  actorName: string;
  actorPhoto?: string;
  action: string;
  details: string;
  createdAt?: unknown;
}

export interface ProjectInvite {
  id: string;
  projectId: string;
  projectName: string;
  invitedEmail: string;
  role: 'Admin' | 'Member' | 'Viewer';
  invitedBy: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'revoked';
  expiresAt?: string;
  expiresAtMs?: number;
  acceptedBy?: string;
  acceptedAt?: unknown;
  createdAt?: unknown;
}

export interface SharedBoardColumn {
  id: string;
  title: string;
  order: number;
  wipLimit?: number;
  isDoneColumn: boolean;
}

export interface SharedBoardTask {
  id: string;
  columnId: string;
  status: string;
  title: string;
  priority: TaskPriority;
  dueDate?: string;
  labels: string[];
  coverColor?: string;
  subtaskDone: number;
  subtaskTotal: number;
  assigneeNames: string[];
}

export interface SharedBoardSnapshot {
  token: string;
  projectId: string;
  projectName: string;
  projectDescription: string;
  projectColor: string;
  enabled: boolean;
  createdBy: string;
  columns: SharedBoardColumn[];
  tasks: SharedBoardTask[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  actorId: string;
  actorName: string;
  projectId: string;
  taskId?: string;
  type: 'assigned' | 'mentioned' | 'comment' | 'due_soon' | 'invited';
  title: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export interface BoardPresence {
  uid: string;
  displayName: string;
  photoURL?: string;
  lastActiveAt?: unknown;
}

export interface TaskFilterState {
  search: string;
  assignee: string;
  priority: string;
  label: string;
  status: string;
  dueFilter: 'all' | 'overdue' | 'today' | 'week';
}

export interface SavedFilterView {
  id: string;
  name: string;
  filters: TaskFilterState;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}
