import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ActivityEntry,
  AppNotification,
  BoardColumn,
  BoardPresence,
  MemberProfile,
  Project,
  ProjectInvite,
  ProjectRole,
  ProjectTaskCounts,
  SharedBoardSnapshot,
  TaskComment,
  TaskItem,
} from '../types/taskora';
import {
  clampArray,
  FIELD_LIMITS,
  generateSafeId,
  isValidFirestoreId,
  sanitizePlainText,
  sanitizeSafeUrl,
} from '../utils/sanitize';

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

export const DEFAULT_COLUMNS_TEMPLATE: Array<{ title: string; isDoneColumn: boolean }> = [
  { title: 'Backlog', isDoneColumn: false },
  { title: 'To Do', isDoneColumn: false },
  { title: 'In Progress', isDoneColumn: false },
  { title: 'In Review', isDoneColumn: false },
  { title: 'Done', isDoneColumn: true },
];

export function subscribeUserProjects(
  uid: string,
  onData: (projects: Project[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(
    collection(db, path),
    where('memberIds', 'array-contains', uid),
    orderBy('updatedAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Projects listener error:', err);
    }
  );
}

export function subscribeProjectColumns(
  projectId: string,
  onData: (columns: BoardColumn[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `projects/${projectId}/columns`;
  const q = query(
    collection(db, path),
    where('projectId', '==', projectId),
    orderBy('order', 'asc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as BoardColumn)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Columns listener error:', err);
    }
  );
}

export function subscribeProjectTasks(
  projectId: string,
  onData: (tasks: TaskItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `projects/${projectId}/tasks`;
  const q = query(
    collection(db, path),
    where('projectId', '==', projectId),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TaskItem)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Tasks listener error:', err);
    }
  );
}

export function subscribeTaskComments(
  projectId: string,
  taskId: string,
  onData: (comments: TaskComment[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `projects/${projectId}/tasks/${taskId}/comments`;
  const q = query(
    collection(db, path),
    where('projectId', '==', projectId),
    where('taskId', '==', taskId),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TaskComment)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Comments listener error:', err);
    }
  );
}

export function subscribeProjectActivity(
  projectId: string,
  onData: (entries: ActivityEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `projects/${projectId}/activity`;
  const q = query(
    collection(db, path),
    where('projectId', '==', projectId),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityEntry)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Activity listener error:', err);
    }
  );
}

export function subscribeUserNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(
    collection(db, path),
    where('recipientUid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AppNotification)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Notifications listener error:', err);
    }
  );
}

export function subscribeProjectPresence(
  projectId: string,
  onData: (viewers: BoardPresence[]) => void
): Unsubscribe {
  const path = `projects/${projectId}/presence`;
  const q = query(collection(db, path), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as BoardPresence));
    },
    () => {
      // Presence listeners fail silently on transient offline states
    }
  );
}

export function subscribeProjectInvites(
  projectId: string,
  onData: (invites: ProjectInvite[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `projects/${projectId}/invites`;
  const q = query(
    collection(db, path),
    where('projectId', '==', projectId),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProjectInvite)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Invites listener error:', err);
    }
  );
}

export async function createProjectWithDefaults(params: {
  ownerUid: string;
  ownerName: string;
  ownerPhoto?: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  deadline?: string;
}): Promise<string> {
  const projectId = generateSafeId('proj');
  const projectRef = doc(db, 'projects', projectId);

  const ownerProfile: MemberProfile = stripUndefined({
    uid: params.ownerUid,
    displayName: sanitizePlainText(params.ownerName, FIELD_LIMITS.displayNameMax) || 'Owner',
    photoURL: sanitizeSafeUrl(params.ownerPhoto) || undefined,
    role: 'Owner' as ProjectRole,
  });

  const payload = stripUndefined({
    id: projectId,
    name: sanitizePlainText(params.name, FIELD_LIMITS.projectNameMax) || 'Untitled Project',
    description: sanitizePlainText(params.description, FIELD_LIMITS.projectDescMax),
    color: sanitizePlainText(params.color, 20) || '#6366F1',
    icon: sanitizePlainText(params.icon, 40) || 'FolderKanban',
    deadline: params.deadline ? sanitizePlainText(params.deadline, 40) : undefined,
    ownerId: params.ownerUid,
    archived: false,
    members: { [params.ownerUid]: 'Owner' },
    memberIds: [params.ownerUid],
    memberProfiles: { [params.ownerUid]: ownerProfile },
    taskCounts: { total: 0, completed: 0, inProgress: 0, overdue: 0 },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(projectRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}`);
  }

  // Create default 5 columns and initial activity entry
  const batch = writeBatch(db);
  DEFAULT_COLUMNS_TEMPLATE.forEach((col, index) => {
    const colId = generateSafeId('col');
    const colRef = doc(db, 'projects', projectId, 'columns', colId);
    batch.set(colRef, {
      id: colId,
      projectId,
      title: col.title,
      order: index,
      isDoneColumn: col.isDoneColumn,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const actId = generateSafeId('act');
  const actRef = doc(db, 'projects', projectId, 'activity', actId);
  batch.set(
    actRef,
    stripUndefined({
      id: actId,
      projectId,
      actorId: params.ownerUid,
      actorName: ownerProfile.displayName,
      actorPhoto: ownerProfile.photoURL,
      action: 'Created project',
      details: payload.name,
      createdAt: serverTimestamp(),
    })
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/columns`);
  }

  return projectId;
}

export async function updateProjectSettings(
  projectId: string,
  patch: Partial<
    Pick<
      Project,
      'name' | 'description' | 'color' | 'icon' | 'deadline' | 'archived' | 'members' | 'memberIds' | 'memberProfiles' | 'shareToken'
    >
  >
): Promise<void> {
  const ref = doc(db, 'projects', projectId);
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.name !== undefined) {
    cleanPatch.name = sanitizePlainText(patch.name, FIELD_LIMITS.projectNameMax) || 'Untitled Project';
  }
  if (patch.description !== undefined) {
    cleanPatch.description = sanitizePlainText(patch.description, FIELD_LIMITS.projectDescMax);
  }
  if (patch.color !== undefined) cleanPatch.color = sanitizePlainText(patch.color, 20);
  if (patch.icon !== undefined) cleanPatch.icon = sanitizePlainText(patch.icon, 40);
  if (patch.deadline !== undefined) cleanPatch.deadline = sanitizePlainText(patch.deadline, 40);
  if (patch.archived !== undefined) cleanPatch.archived = Boolean(patch.archived);
  if (patch.members !== undefined) cleanPatch.members = patch.members;
  if (patch.memberIds !== undefined) cleanPatch.memberIds = patch.memberIds.slice(0, 50);
  if (patch.memberProfiles !== undefined) cleanPatch.memberProfiles = patch.memberProfiles;
  if (patch.shareToken !== undefined) {
    cleanPatch.shareToken = sanitizePlainText(patch.shareToken, 100);
  }

  try {
    await updateDoc(ref, cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProjectDoc(projectId: string): Promise<void> {
  const ref = doc(db, 'projects', projectId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function syncProjectTaskCounts(
  projectId: string,
  counts: ProjectTaskCounts
): Promise<void> {
  const ref = doc(db, 'projects', projectId);
  try {
    await updateDoc(ref, {
      taskCounts: counts,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function createBoardColumn(
  projectId: string,
  title: string,
  order: number,
  wipLimit?: number,
  isDoneColumn = false
): Promise<string> {
  const columnId = generateSafeId('col');
  const ref = doc(db, 'projects', projectId, 'columns', columnId);
  const payload = stripUndefined({
    id: columnId,
    projectId,
    title: sanitizePlainText(title, FIELD_LIMITS.columnTitleMax) || 'Column',
    order,
    wipLimit: typeof wipLimit === 'number' && wipLimit > 0 ? wipLimit : undefined,
    isDoneColumn,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/columns/${columnId}`);
  }
  return columnId;
}

export async function updateBoardColumn(
  projectId: string,
  columnId: string,
  patch: Partial<Pick<BoardColumn, 'title' | 'order' | 'wipLimit' | 'isDoneColumn'>>
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'columns', columnId);
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) {
    clean.title = sanitizePlainText(patch.title, FIELD_LIMITS.columnTitleMax) || 'Column';
  }
  if (patch.order !== undefined) clean.order = patch.order;
  if (patch.wipLimit !== undefined) clean.wipLimit = patch.wipLimit;
  if (patch.isDoneColumn !== undefined) clean.isDoneColumn = patch.isDoneColumn;
  try {
    await updateDoc(ref, clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/columns/${columnId}`);
  }
}

export async function deleteBoardColumn(projectId: string, columnId: string): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'columns', columnId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/columns/${columnId}`);
  }
}

export async function logProjectActivity(params: {
  projectId: string;
  taskId?: string;
  actorId: string;
  actorName: string;
  actorPhoto?: string;
  action: string;
  details: string;
}): Promise<void> {
  const activityId = generateSafeId('act');
  const ref = doc(db, 'projects', params.projectId, 'activity', activityId);
  const payload = stripUndefined({
    id: activityId,
    projectId: params.projectId,
    taskId: params.taskId,
    actorId: params.actorId,
    actorName: sanitizePlainText(params.actorName, FIELD_LIMITS.displayNameMax) || 'User',
    actorPhoto: sanitizeSafeUrl(params.actorPhoto) || undefined,
    action: sanitizePlainText(params.action, 120) || 'Updated project',
    details: sanitizePlainText(params.details, FIELD_LIMITS.activityDetailsMax),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/activity/${activityId}`);
  }
}

export async function sendInAppNotification(params: {
  recipientUid: string;
  actorId: string;
  actorName: string;
  projectId: string;
  taskId?: string;
  type: AppNotification['type'];
  title: string;
  message: string;
}): Promise<void> {
  if (!isValidFirestoreId(params.recipientUid) || params.recipientUid === params.actorId) return;
  const notificationId = generateSafeId('notif');
  const ref = doc(db, 'users', params.recipientUid, 'notifications', notificationId);
  const payload = stripUndefined({
    id: notificationId,
    recipientUid: params.recipientUid,
    actorId: params.actorId,
    actorName: sanitizePlainText(params.actorName, FIELD_LIMITS.displayNameMax) || 'Teammate',
    projectId: params.projectId,
    taskId: params.taskId,
    type: params.type,
    title: sanitizePlainText(params.title, 160),
    message: sanitizePlainText(params.message, 400),
    read: false,
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch {
    // Non-blocking notification failure
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const ref = doc(db, 'users', uid, 'notifications', notificationId);
  try {
    await updateDoc(ref, { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  const batch = writeBatch(db);
  unreadIds.slice(0, 50).forEach((id) => {
    batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export async function createTaskDoc(params: {
  projectId: string;
  creatorId: string;
  creatorName: string;
  creatorPhoto?: string;
  task: Omit<TaskItem, 'id' | 'projectId' | 'creatorId' | 'commentCount' | 'createdAt' | 'updatedAt'>;
}): Promise<string> {
  const taskId = generateSafeId('task');
  const ref = doc(db, 'projects', params.projectId, 'tasks', taskId);
  const cleanTitle = sanitizePlainText(params.task.title, FIELD_LIMITS.taskTitleMax) || 'Untitled task';

  const payload = stripUndefined({
    id: taskId,
    projectId: params.projectId,
    columnId: params.task.columnId,
    status: sanitizePlainText(params.task.status, 60) || 'To Do',
    title: cleanTitle,
    description: sanitizePlainText(params.task.description, FIELD_LIMITS.taskDescMax),
    priority: params.task.priority,
    order: params.task.order,
    assignees: clampArray(params.task.assignees, FIELD_LIMITS.maxAssignees),
    labels: clampArray(
      params.task.labels.map((l) => sanitizePlainText(l, 40)).filter(Boolean),
      FIELD_LIMITS.maxLabels
    ),
    startDate: params.task.startDate ? sanitizePlainText(params.task.startDate, 40) : undefined,
    dueDate: params.task.dueDate ? sanitizePlainText(params.task.dueDate, 40) : undefined,
    subtasks: clampArray(params.task.subtasks, FIELD_LIMITS.maxSubtasks),
    estimatedMinutes:
      typeof params.task.estimatedMinutes === 'number' ? params.task.estimatedMinutes : undefined,
    commentCount: 0,
    attachmentCount: params.task.attachments?.length || 0,
    attachments: params.task.attachments?.length
      ? clampArray(params.task.attachments, FIELD_LIMITS.maxAttachments)
      : undefined,
    coverColor: params.task.coverColor ? sanitizePlainText(params.task.coverColor, 20) : undefined,
    recurrence: params.task.recurrence || undefined,
    blockedBy: params.task.blockedBy?.length
      ? clampArray(params.task.blockedBy.filter((id) => typeof id === 'string' && id.trim()), 20)
      : undefined,
    trackedSeconds: typeof params.task.trackedSeconds === 'number' ? Math.max(0, Math.round(params.task.trackedSeconds)) : undefined,
    timerRunningSince: params.task.timerRunningSince ? sanitizePlainText(params.task.timerRunningSince, 40) : undefined,
    creatorId: params.creatorId,
    completedAt: params.task.completedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/tasks/${taskId}`);
  }

  await logProjectActivity({
    projectId: params.projectId,
    taskId,
    actorId: params.creatorId,
    actorName: params.creatorName,
    actorPhoto: params.creatorPhoto,
    action: 'Created task',
    details: cleanTitle,
  });

  // Notify assignees
  for (const assigneeUid of payload.assignees) {
    await sendInAppNotification({
      recipientUid: assigneeUid,
      actorId: params.creatorId,
      actorName: params.creatorName,
      projectId: params.projectId,
      taskId,
      type: 'assigned',
      title: 'Assigned to task',
      message: `${params.creatorName} assigned you to "${cleanTitle}".`,
    });
  }

  return taskId;
}

export async function updateTaskDoc(params: {
  projectId: string;
  taskId: string;
  actorId: string;
  actorName: string;
  actorPhoto?: string;
  patch: Partial<TaskItem>;
  activityAction?: string;
  activityDetails?: string;
  newlyAssignedUids?: string[];
}): Promise<void> {
  const ref = doc(db, 'projects', params.projectId, 'tasks', params.taskId);
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (params.patch.columnId !== undefined) cleanPatch.columnId = params.patch.columnId;
  if (params.patch.status !== undefined) cleanPatch.status = sanitizePlainText(params.patch.status, 60);
  if (params.patch.title !== undefined) {
    cleanPatch.title = sanitizePlainText(params.patch.title, FIELD_LIMITS.taskTitleMax) || 'Untitled task';
  }
  if (params.patch.description !== undefined) {
    cleanPatch.description = sanitizePlainText(params.patch.description, FIELD_LIMITS.taskDescMax);
  }
  if (params.patch.priority !== undefined) cleanPatch.priority = params.patch.priority;
  if (params.patch.order !== undefined) cleanPatch.order = params.patch.order;
  if (params.patch.assignees !== undefined) {
    cleanPatch.assignees = clampArray(params.patch.assignees, FIELD_LIMITS.maxAssignees);
  }
  if (params.patch.labels !== undefined) {
    cleanPatch.labels = clampArray(
      params.patch.labels.map((l) => sanitizePlainText(l, 40)).filter(Boolean),
      FIELD_LIMITS.maxLabels
    );
  }
  if (params.patch.startDate !== undefined) cleanPatch.startDate = sanitizePlainText(params.patch.startDate, 40);
  if (params.patch.dueDate !== undefined) cleanPatch.dueDate = sanitizePlainText(params.patch.dueDate, 40);
  if (params.patch.subtasks !== undefined) {
    cleanPatch.subtasks = clampArray(params.patch.subtasks, FIELD_LIMITS.maxSubtasks);
  }
  if (params.patch.estimatedMinutes !== undefined) cleanPatch.estimatedMinutes = params.patch.estimatedMinutes;
  if (params.patch.attachments !== undefined) {
    const clamped = clampArray(params.patch.attachments, FIELD_LIMITS.maxAttachments);
    cleanPatch.attachments = clamped;
    cleanPatch.attachmentCount = clamped.length;
  }
  if (params.patch.coverColor !== undefined) {
    cleanPatch.coverColor = sanitizePlainText(params.patch.coverColor, 20);
  }
  if (params.patch.recurrence !== undefined) {
    cleanPatch.recurrence = params.patch.recurrence;
  }
  if (params.patch.blockedBy !== undefined) {
    cleanPatch.blockedBy = clampArray(
      params.patch.blockedBy.filter((id) => typeof id === 'string' && id.trim()),
      20
    );
  }
  if (params.patch.trackedSeconds !== undefined) {
    cleanPatch.trackedSeconds = Math.max(0, Math.round(params.patch.trackedSeconds));
  }
  if (params.patch.timerRunningSince !== undefined) {
    cleanPatch.timerRunningSince = sanitizePlainText(params.patch.timerRunningSince, 40);
  }
  if (params.patch.completedAt !== undefined) cleanPatch.completedAt = params.patch.completedAt;

  try {
    await updateDoc(ref, cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/tasks/${params.taskId}`);
  }

  if (params.activityAction) {
    await logProjectActivity({
      projectId: params.projectId,
      taskId: params.taskId,
      actorId: params.actorId,
      actorName: params.actorName,
      actorPhoto: params.actorPhoto,
      action: params.activityAction,
      details: params.activityDetails || '',
    });
  }

  if (params.newlyAssignedUids?.length) {
    for (const uid of params.newlyAssignedUids) {
      await sendInAppNotification({
        recipientUid: uid,
        actorId: params.actorId,
        actorName: params.actorName,
        projectId: params.projectId,
        taskId: params.taskId,
        type: 'assigned',
        title: 'Assigned to task',
        message: `${params.actorName} assigned you to "${params.activityDetails || 'a task'}".`,
      });
    }
  }
}

export async function deleteTaskDoc(
  projectId: string,
  taskId: string,
  actor: { uid: string; displayName: string; photoURL?: string },
  taskTitle: string
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'tasks', taskId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/tasks/${taskId}`);
  }

  await logProjectActivity({
    projectId,
    actorId: actor.uid,
    actorName: actor.displayName,
    actorPhoto: actor.photoURL,
    action: 'Deleted task',
    details: taskTitle,
  });
}

export async function addTaskComment(params: {
  projectId: string;
  taskId: string;
  taskTitle: string;
  taskCreatorAndAssignees: string[];
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  body: string;
  mentions: string[];
}): Promise<string> {
  const commentId = generateSafeId('cmt');
  const commentRef = doc(db, 'projects', params.projectId, 'tasks', params.taskId, 'comments', commentId);
  const taskRef = doc(db, 'projects', params.projectId, 'tasks', params.taskId);
  const cleanBody = sanitizePlainText(params.body, FIELD_LIMITS.commentBodyMax);

  const batch = writeBatch(db);
  batch.set(
    commentRef,
    stripUndefined({
      id: commentId,
      projectId: params.projectId,
      taskId: params.taskId,
      authorId: params.authorId,
      authorName: sanitizePlainText(params.authorName, FIELD_LIMITS.displayNameMax) || 'Teammate',
      authorPhoto: sanitizeSafeUrl(params.authorPhoto) || undefined,
      body: cleanBody,
      mentions: clampArray(params.mentions, 10),
      reactions: {},
      edited: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  batch.update(taskRef, {
    commentCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `projects/${params.projectId}/tasks/${params.taskId}/comments/${commentId}`
    );
  }

  await logProjectActivity({
    projectId: params.projectId,
    taskId: params.taskId,
    actorId: params.authorId,
    actorName: params.authorName,
    actorPhoto: params.authorPhoto,
    action: 'Commented on task',
    details: params.taskTitle,
  });

  const mentionedSet = new Set(params.mentions);
  for (const uid of mentionedSet) {
    await sendInAppNotification({
      recipientUid: uid,
      actorId: params.authorId,
      actorName: params.authorName,
      projectId: params.projectId,
      taskId: params.taskId,
      type: 'mentioned',
      title: 'Mentioned in a comment',
      message: `${params.authorName} mentioned you on "${params.taskTitle}".`,
    });
  }

  for (const uid of params.taskCreatorAndAssignees) {
    if (!mentionedSet.has(uid)) {
      await sendInAppNotification({
        recipientUid: uid,
        actorId: params.authorId,
        actorName: params.authorName,
        projectId: params.projectId,
        taskId: params.taskId,
        type: 'comment',
        title: 'New comment on your task',
        message: `${params.authorName} commented on "${params.taskTitle}".`,
      });
    }
  }

  return commentId;
}

export async function editTaskComment(
  projectId: string,
  taskId: string,
  commentId: string,
  body: string,
  mentions: string[]
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'tasks', taskId, 'comments', commentId);
  try {
    await updateDoc(ref, {
      body: sanitizePlainText(body, FIELD_LIMITS.commentBodyMax),
      mentions: clampArray(mentions, 10),
      edited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `projects/${projectId}/tasks/${taskId}/comments/${commentId}`
    );
  }
}

export async function toggleCommentReaction(
  projectId: string,
  taskId: string,
  commentId: string,
  reactions: Record<string, string[]>
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'tasks', taskId, 'comments', commentId);
  try {
    await updateDoc(ref, {
      reactions,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `projects/${projectId}/tasks/${taskId}/comments/${commentId}`
    );
  }
}

export async function deleteTaskComment(
  projectId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  const commentRef = doc(db, 'projects', projectId, 'tasks', taskId, 'comments', commentId);
  const taskRef = doc(db, 'projects', projectId, 'tasks', taskId);
  const batch = writeBatch(db);
  batch.delete(commentRef);
  batch.update(taskRef, {
    commentCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `projects/${projectId}/tasks/${taskId}/comments/${commentId}`
    );
  }
}

export async function createProjectInvite(params: {
  projectId: string;
  projectName: string;
  invitedEmail: string;
  role: 'Admin' | 'Member' | 'Viewer';
  invitedBy: string;
  invitedByName: string;
  expiresInHours?: number | null;
}): Promise<string> {
  const inviteId = generateSafeId('inv');
  const ref = doc(db, 'projects', params.projectId, 'invites', inviteId);
  const expiresAtMs =
    typeof params.expiresInHours === 'number' && params.expiresInHours > 0
      ? Date.now() + params.expiresInHours * 60 * 60 * 1000
      : undefined;
  const expiresAt = expiresAtMs ? new Date(expiresAtMs).toISOString() : undefined;

  const payload = stripUndefined({
    id: inviteId,
    projectId: params.projectId,
    projectName: sanitizePlainText(params.projectName, FIELD_LIMITS.projectNameMax),
    invitedEmail: sanitizePlainText(params.invitedEmail.toLowerCase(), 160),
    role: params.role,
    invitedBy: params.invitedBy,
    invitedByName: sanitizePlainText(params.invitedByName, FIELD_LIMITS.displayNameMax),
    status: 'pending',
    expiresAt,
    expiresAtMs,
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/invites/${inviteId}`);
  }
  return inviteId;
}

export async function revokeProjectInvite(projectId: string, inviteId: string): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'invites', inviteId);
  try {
    await updateDoc(ref, { status: 'revoked' });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/invites/${inviteId}`);
  }
}

export async function getInviteDetails(
  projectId: string,
  inviteId: string
): Promise<ProjectInvite | null> {
  if (!isValidFirestoreId(projectId) || !isValidFirestoreId(inviteId)) return null;
  const ref = doc(db, 'projects', projectId, 'invites', inviteId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as ProjectInvite;
  } catch {
    return null;
  }
}

export async function acceptProjectInvite(params: {
  projectId: string;
  invite: ProjectInvite;
  uid: string;
  displayName: string;
  photoURL?: string;
}): Promise<void> {
  const inviteRef = doc(db, 'projects', params.projectId, 'invites', params.invite.id);
  const projectRef = doc(db, 'projects', params.projectId);
  const memberProfile: MemberProfile = stripUndefined({
    uid: params.uid,
    displayName: sanitizePlainText(params.displayName, FIELD_LIMITS.displayNameMax) || 'Teammate',
    photoURL: sanitizeSafeUrl(params.photoURL) || undefined,
    role: params.invite.role,
  });

  const batch = writeBatch(db);
  batch.update(inviteRef, {
    status: 'accepted',
    acceptedBy: params.uid,
    acceptedAt: serverTimestamp(),
  });
  batch.update(projectRef, {
    [`members.${params.uid}`]: params.invite.role,
    memberIds: arrayUnion(params.uid),
    [`memberProfiles.${params.uid}`]: memberProfile,
    acceptedInviteId: params.invite.id,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}`);
  }
}

export async function upsertBoardPresence(
  projectId: string,
  uid: string,
  displayName: string,
  photoURL?: string
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'presence', uid);
  const payload = stripUndefined({
    uid,
    displayName: sanitizePlainText(displayName, FIELD_LIMITS.displayNameMax) || 'Teammate',
    photoURL: sanitizeSafeUrl(photoURL) || undefined,
    lastActiveAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch {
    // Presence heartbeat errors are non-fatal
  }
}

export async function removeBoardPresence(projectId: string, uid: string): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'presence', uid);
  try {
    await deleteDoc(ref);
  } catch {
    // Non-fatal cleanup
  }
}

export async function batchReorderTasks(
  projectId: string,
  updates: Array<{ taskId: string; columnId: string; status: string; order: number; completedAt?: string }>
): Promise<void> {
  if (updates.length === 0) return;
  const batch = writeBatch(db);
  updates.slice(0, 100).forEach((item) => {
    const ref = doc(db, 'projects', projectId, 'tasks', item.taskId);
    const patch: Record<string, unknown> = {
      columnId: item.columnId,
      status: sanitizePlainText(item.status, 60),
      order: item.order,
      updatedAt: serverTimestamp(),
    };
    if (item.completedAt !== undefined) {
      patch.completedAt = item.completedAt;
    }
    batch.update(ref, patch);
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/tasks`);
  }
}

export async function fetchAllProjectTasksOnce(projectId: string): Promise<TaskItem[]> {
  const path = `projects/${projectId}/tasks`;
  try {
    const q = query(collection(db, path), where('projectId', '==', projectId), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as TaskItem));
  } catch {
    return [];
  }
}

export async function batchUpdateTasksDoc(
  projectId: string,
  taskIds: string[],
  patch: Partial<Pick<TaskItem, 'columnId' | 'status' | 'priority' | 'assignees' | 'completedAt'>>
): Promise<void> {
  if (taskIds.length === 0) return;
  const batch = writeBatch(db);
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.columnId !== undefined) clean.columnId = patch.columnId;
  if (patch.status !== undefined) clean.status = sanitizePlainText(patch.status, 60);
  if (patch.priority !== undefined) clean.priority = patch.priority;
  if (patch.assignees !== undefined) clean.assignees = clampArray(patch.assignees, FIELD_LIMITS.maxAssignees);
  if (patch.completedAt !== undefined) clean.completedAt = patch.completedAt;

  taskIds.slice(0, 100).forEach((taskId) => {
    batch.update(doc(db, 'projects', projectId, 'tasks', taskId), clean);
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/tasks`);
  }
}

export async function batchDeleteTasksDoc(projectId: string, taskIds: string[]): Promise<void> {
  if (taskIds.length === 0) return;
  const batch = writeBatch(db);
  taskIds.slice(0, 100).forEach((taskId) => {
    batch.delete(doc(db, 'projects', projectId, 'tasks', taskId));
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/tasks`);
  }
}

export async function publishSharedBoardSnapshot(params: {
  token: string;
  project: Project;
  columns: BoardColumn[];
  tasks: TaskItem[];
  actorUid: string;
  isNew: boolean;
}): Promise<void> {
  const ref = doc(db, 'sharedBoards', params.token);
  const columns = params.columns
    .slice()
    .sort((a, b) => a.order - b.order)
    .slice(0, 30)
    .map((col) =>
      stripUndefined({
        id: col.id,
        title: sanitizePlainText(col.title, FIELD_LIMITS.columnTitleMax),
        order: col.order,
        wipLimit: col.wipLimit,
        isDoneColumn: Boolean(col.isDoneColumn),
      })
    );

  const tasks = params.tasks.slice(0, 200).map((t) =>
    stripUndefined({
      id: t.id,
      columnId: t.columnId,
      status: sanitizePlainText(t.status, 60),
      title: sanitizePlainText(t.title, FIELD_LIMITS.taskTitleMax),
      priority: t.priority,
      dueDate: t.dueDate ? sanitizePlainText(t.dueDate, 40) : undefined,
      labels: clampArray(t.labels.map((l) => sanitizePlainText(l, 40)), FIELD_LIMITS.maxLabels),
      coverColor: t.coverColor ? sanitizePlainText(t.coverColor, 20) : undefined,
      subtaskDone: t.subtasks.filter((s) => s.completed).length,
      subtaskTotal: t.subtasks.length,
      assigneeNames: t.assignees
        .map((uid) => params.project.memberProfiles[uid]?.displayName || 'Teammate')
        .slice(0, 10),
    })
  );

  const payload = stripUndefined({
    token: params.token,
    projectId: params.project.id,
    projectName: sanitizePlainText(params.project.name, FIELD_LIMITS.projectNameMax),
    projectDescription: sanitizePlainText(params.project.description, FIELD_LIMITS.projectDescMax),
    projectColor: sanitizePlainText(params.project.color, 20) || '#6366F1',
    enabled: true,
    createdBy: params.actorUid,
    columns,
    tasks,
    createdAt: params.isNew ? serverTimestamp() : undefined,
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(ref, payload, { merge: !params.isNew });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `sharedBoards/${params.token}`);
  }
}

export async function disableSharedBoardSnapshot(token: string): Promise<void> {
  if (!token || token.length < 20) return;
  const ref = doc(db, 'sharedBoards', token);
  try {
    await updateDoc(ref, {
      enabled: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sharedBoards/${token}`);
  }
}

export async function getSharedBoardSnapshot(token: string): Promise<SharedBoardSnapshot | null> {
  if (!token || token.length < 20 || !isValidFirestoreId(token)) return null;
  const ref = doc(db, 'sharedBoards', token);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as SharedBoardSnapshot;
    if (!data.enabled) return null;
    return data;
  } catch {
    return null;
  }
}
