import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Crosshair,
  FileText,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Palette,
  Pencil,
  Play,
  Plus,
  Repeat,
  Send,
  Square,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toggleCommentReaction, useWorkspace } from '../context/WorkspaceContext';
import { SAMPLE_PROJECT_ID } from '../data/sampleWorkspace';
import type {
  Subtask,
  TaskAttachment,
  TaskComment,
  TaskPriority,
  TaskRecurrence,
} from '../types/taskora';
import { addDaysIso, formatRelativeTime } from '../utils/date';
import { formatTrackedDuration } from '../utils/exportProject';
import { generateSafeId, sanitizeSafeUrl } from '../utils/sanitize';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';

const REACTION_EMOJIS = ['👍', '🚀', '🎉', '❤️'];
const COVER_COLORS = ['', '#6366F1', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#EF4444'];

interface TaskDrawerProps {
  open: boolean;
  createMode?: boolean;
  onClose: () => void;
}

type DrawerTab = 'details' | 'subtasks' | 'comments' | 'activity';

export const TaskDrawer: React.FC<TaskDrawerProps> = ({ open, createMode = false, onClose }) => {
  const { user, profile } = useAuth();
  const {
    activeProject,
    columns,
    tasks,
    activity,
    selectedTaskId,
    canEditTasks,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskTimer,
    setFocusTaskId,
    subscribeCommentsForTask,
    addComment,
    editComment,
    toggleReaction,
    deleteComment,
  } = useWorkspace();

  const existingTask = useMemo(
    () => (!createMode && selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) || null : null),
    [createMode, selectedTaskId, tasks]
  );

  const [activeTab, setActiveTab] = useState<DrawerTab>('details');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assignees, setAssignees] = useState<string[]>([]);
  const [labelsInput, setLabelsInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [coverColor, setCoverColor] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [blockedBy, setBlockedBy] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [newAttachmentName, setNewAttachmentName] = useState('');
  const [newAttachmentUrl, setNewAttachmentUrl] = useState('');

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [dirtyVersion, setDirtyVersion] = useState(0);
  const [creating, setCreating] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadedKeyRef = useRef<string>('');
  const pendingDirtyRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      loadedKeyRef.current = '';
      pendingDirtyRef.current = false;
      setSaveState('idle');
      setDirtyVersion(0);
      return;
    }

    const key = createMode ? 'create' : `edit:${existingTask?.id || 'none'}`;
    if (loadedKeyRef.current === key) return;
    loadedKeyRef.current = key;

    setActiveTab('details');
    setConfirmDeleteOpen(false);
    setEditingCommentId(null);
    setSaveState('idle');
    setDirtyVersion(0);
    pendingDirtyRef.current = false;

    if (createMode) {
      setTitle('');
      setDescription('');
      setColumnId(columns[1]?.id || columns[0]?.id || '');
      setPriority('Medium');
      setAssignees(user ? [user.uid] : []);
      setLabelsInput('');
      setStartDate(new Date().toISOString().slice(0, 10));
      setDueDate('');
      setEstimatedMinutes('60');
      setCoverColor('');
      setRecurrence('none');
      setBlockedBy([]);
      setSubtasks([]);
      setAttachments([]);
    } else if (existingTask) {
      setTitle(existingTask.title);
      setDescription(existingTask.description);
      setColumnId(existingTask.columnId);
      setPriority(existingTask.priority);
      setAssignees(existingTask.assignees);
      setLabelsInput(existingTask.labels.join(', '));
      setStartDate(existingTask.startDate || '');
      setDueDate(existingTask.dueDate || '');
      setEstimatedMinutes(existingTask.estimatedMinutes ? String(existingTask.estimatedMinutes) : '');
      setCoverColor(existingTask.coverColor || '');
      setRecurrence(existingTask.recurrence || 'none');
      setBlockedBy(existingTask.blockedBy || []);
      setSubtasks(existingTask.subtasks);
      setAttachments(existingTask.attachments || []);
    }
  }, [open, createMode, existingTask, columns, user]);

  useEffect(() => {
    if (!open || createMode || !existingTask?.timerRunningSince) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, createMode, existingTask?.timerRunningSince]);

  useEffect(() => {
    if (!open || createMode || !existingTask) {
      setComments([]);
      return;
    }
    const unsub = subscribeCommentsForTask(existingTask.id, setComments);
    return unsub;
  }, [open, createMode, existingTask, subscribeCommentsForTask]);

  const parseLabels = useCallback(
    (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
    []
  );

  const persistExistingTask = useCallback(async () => {
    if (createMode || !existingTask || !canEditTasks || !title.trim()) {
      pendingDirtyRef.current = false;
      return;
    }
    const col = columns.find((c) => c.id === columnId) || columns[0];
    if (!col) return;
    const parsedMinutes = estimatedMinutes ? Math.max(0, Number(estimatedMinutes)) : undefined;

    pendingDirtyRef.current = false;
    setSaveState('saving');
    try {
      await updateTask(
        existingTask.id,
        {
          title: title.trim(),
          description,
          columnId: col.id,
          status: col.title,
          priority,
          assignees,
          labels: parseLabels(labelsInput),
          startDate: startDate || '',
          dueDate: dueDate || '',
          subtasks,
          estimatedMinutes: parsedMinutes,
          attachments,
          attachmentCount: attachments.length,
          coverColor,
          recurrence,
          blockedBy,
        },
        existingTask.columnId !== col.id ? `Moved task to ${col.title}` : 'Updated task details'
      );
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  }, [
    createMode,
    existingTask,
    canEditTasks,
    title,
    description,
    columns,
    columnId,
    priority,
    assignees,
    labelsInput,
    startDate,
    dueDate,
    estimatedMinutes,
    subtasks,
    attachments,
    coverColor,
    recurrence,
    blockedBy,
    parseLabels,
    updateTask,
  ]);

  const markDirty = () => {
    if (createMode || !canEditTasks) return;
    pendingDirtyRef.current = true;
    setSaveState('saving');
    setDirtyVersion((v) => v + 1);
  };

  useEffect(() => {
    if (!open || createMode || !existingTask || !canEditTasks || dirtyVersion === 0) return;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void persistExistingTask();
    }, 650);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [open, createMode, existingTask, canEditTasks, dirtyVersion, persistExistingTask]);

  const handleClose = useCallback(async () => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingDirtyRef.current && !createMode && existingTask && canEditTasks && title.trim()) {
      await persistExistingTask();
    }
    onClose();
  }, [createMode, existingTask, canEditTasks, title, persistExistingTask, onClose]);

  useEffect(() => {
    if (!open || confirmDeleteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmDeleteOpen, handleClose]);

  if (!open || !activeProject) return null;
  if (!createMode && !existingTask) return null;

  const membersList = Object.values(activeProject.memberProfiles);
  const doneColIds = new Set(columns.filter((c) => c.isDoneColumn).map((c) => c.id));
  const candidateBlockers = tasks.filter((t) => !existingTask || t.id !== existingTask.id);

  const liveTrackedSec = (() => {
    const base = existingTask?.trackedSeconds || 0;
    if (!existingTask?.timerRunningSince) return base;
    const started = new Date(existingTask.timerRunningSince).getTime();
    if (Number.isNaN(started)) return base;
    return base + Math.max(0, Math.round((nowMs - started) / 1000));
  })();

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canEditTasks) return;
    const col = columns.find((c) => c.id === columnId) || columns[0];
    const parsedMinutes = estimatedMinutes ? Math.max(0, Number(estimatedMinutes)) : undefined;
    setCreating(true);
    try {
      await createTask({
        columnId: col.id,
        status: col.title,
        title: title.trim(),
        description,
        priority,
        order: tasks.filter((t) => t.columnId === col.id).length,
        assignees,
        labels: parseLabels(labelsInput),
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        subtasks,
        estimatedMinutes: parsedMinutes,
        attachmentCount: attachments.length,
        attachments,
        coverColor: coverColor || undefined,
        recurrence: recurrence !== 'none' ? recurrence : undefined,
        blockedBy: blockedBy.length ? blockedBy : undefined,
      });
      onClose();
    } finally {
      setCreating(false);
    }
  };

  const toggleAssignee = (uid: string) => {
    if (!canEditTasks) return;
    setAssignees((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
    markDirty();
  };

  const toggleBlockedBy = (depId: string) => {
    if (!canEditTasks) return;
    setBlockedBy((prev) =>
      prev.includes(depId) ? prev.filter((id) => id !== depId) : [...prev, depId]
    );
    markDirty();
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim() || !canEditTasks) return;
    setSubtasks((prev) => [
      ...prev,
      { id: generateSafeId('sub'), title: newSubtaskTitle.trim(), completed: false },
    ]);
    setNewSubtaskTitle('');
    markDirty();
  };

  const handleAddAttachment = () => {
    if (!newAttachmentName.trim() || !canEditTasks) return;
    const safeUrl = sanitizeSafeUrl(newAttachmentUrl) || '#';
    setAttachments((prev) => [
      ...prev,
      { id: generateSafeId('att'), name: newAttachmentName.trim(), url: safeUrl },
    ]);
    setNewAttachmentName('');
    setNewAttachmentUrl('');
    markDirty();
  };

  const extractMentions = (text: string): string[] => {
    const matched: string[] = [];
    membersList.forEach((m) => {
      if (text.toLowerCase().includes(`@${m.displayName.toLowerCase()}`)) {
        matched.push(m.uid);
      }
    });
    return matched;
  };

  const handleCommentInput = (val: string) => {
    setCommentDraft(val);
    const match = val.match(/@([a-zA-Z0-9\s]{0,20})$/);
    if (match) {
      setMentionQuery(match[1].toLowerCase());
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (displayName: string) => {
    setCommentDraft((prev) => prev.replace(/@([a-zA-Z0-9\s]{0,20})$/, `@${displayName} `));
    setMentionQuery(null);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingTask || !commentDraft.trim() || !canEditTasks) return;
    const mentions = extractMentions(commentDraft);
    await addComment(existingTask.id, commentDraft.trim(), mentions);
    setCommentDraft('');
    setMentionQuery(null);
  };

  const handleReactionClick = async (comment: TaskComment, emoji: string) => {
    if (!existingTask || !canEditTasks) return;
    if (activeProject.id === SAMPLE_PROJECT_ID) {
      await toggleReaction(existingTask.id, comment.id, emoji);
      return;
    }
    const uid = user?.uid;
    if (!uid) return;
    const current = comment.reactions[emoji] || [];
    const nextList = current.includes(uid)
      ? current.filter((u) => u !== uid)
      : [...current, uid];
    await toggleCommentReaction(activeProject.id, existingTask.id, comment.id, {
      ...comment.reactions,
      [emoji]: nextList,
    });
  };

  const taskActivity = existingTask
    ? activity.filter((a) => a.taskId === existingTask.id)
    : [];

  const doneCount = subtasks.filter((s) => s.completed).length;
  const subtaskPct = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;

  const todayIso = addDaysIso(0);
  const tomorrowIso = addDaysIso(1);
  const nextWeekIso = addDaysIso(7);

  const tabs: Array<{ id: DrawerTab; label: string; count?: number; Icon: typeof FileText }> = createMode
    ? [
        { id: 'details', label: 'Details', Icon: FileText },
        { id: 'subtasks', label: 'Subtasks', count: subtasks.length, Icon: CheckSquare },
      ]
    : [
        { id: 'details', label: 'Details', Icon: FileText },
        { id: 'subtasks', label: 'Subtasks', count: subtasks.length, Icon: CheckSquare },
        { id: 'comments', label: 'Comments', count: comments.length, Icon: MessageSquare },
        { id: 'activity', label: 'Activity', count: taskActivity.length, Icon: Activity },
      ];

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={createMode ? 'Create task' : `Edit ${existingTask?.title}`}
        className="fixed inset-0 z-50 flex justify-end bg-[var(--overlay-backdrop)] backdrop-blur-xs"
        onClick={() => void handleClose()}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full md:max-w-xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-strong)] shadow-[var(--shadow-elevated)] flex flex-col overflow-hidden"
        >
          {coverColor && <div className="h-2 w-full shrink-0" style={{ backgroundColor: coverColor }} />}

          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeProject.color }}
              />
              <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                {createMode ? `New Task · ${activeProject.name}` : activeProject.name}
              </span>
              {!createMode && saveState === 'saving' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Saving...</span>
                </span>
              )}
              {!createMode && saveState === 'saved' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-success)] shrink-0">
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!createMode && existingTask && (
                <>
                  {canEditTasks && (
                    <button
                      type="button"
                      onClick={() => void toggleTaskTimer(existingTask.id)}
                      className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono-num font-semibold transition-colors ${
                        existingTask.timerRunningSince
                          ? 'border-[var(--color-danger)]/50 bg-[var(--color-danger-bg)] text-[var(--color-danger)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-base)] text-[var(--text-primary)] hover:border-[var(--accent-indigo)]'
                      }`}
                    >
                      {existingTask.timerRunningSince ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Play className="w-3 h-3 text-[var(--accent-text)]" />
                      )}
                      <span>{liveTrackedSec > 0 ? formatTrackedDuration(liveTrackedSec) : 'Timer'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const id = existingTask.id;
                      void handleClose().then(() => setFocusTaskId(id));
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)] transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    <span className="hidden sm:inline">Focus Mode</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void handleClose()}
                aria-label="Close drawer"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline-editable Title Bar */}
          <div className="px-5 pt-4 pb-2">
            <label htmlFor="task-title" className="sr-only">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              required
              disabled={!canEditTasks}
              maxLength={200}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
              placeholder="Enter a clear task title..."
              className="w-full px-3 py-2 -mx-3 rounded-xl bg-transparent hover:bg-[var(--bg-base)]/60 focus:bg-[var(--bg-base)] border border-transparent hover:border-[var(--border-hairline)] focus:border-[var(--accent-indigo)] font-display text-lg font-bold text-[var(--text-primary)] focus:outline-none transition-colors"
            />
          </div>

          {/* 4-Tab Navigation */}
          <div className="flex items-center gap-1 px-5 border-b border-[var(--border-hairline)] overflow-x-auto">
            {tabs.map(({ id, label, count, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[var(--accent-indigo)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                  <span>{label}</span>
                  {typeof count === 'number' && (
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {activeTab === 'details' && (
              <form id="task-drawer-form" onSubmit={handleCreateTask} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="task-col" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Status / Column
                    </label>
                    <select
                      id="task-col"
                      disabled={!canEditTasks}
                      value={columnId}
                      onChange={(e) => {
                        setColumnId(e.target.value);
                        markDirty();
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="task-prio" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Priority
                    </label>
                    <select
                      id="task-prio"
                      disabled={!canEditTasks}
                      value={priority}
                      onChange={(e) => {
                        setPriority(e.target.value as TaskPriority);
                        markDirty();
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                {/* Dates + Quick Due Presets */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="task-start" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Start Date
                      </label>
                      <input
                        id="task-start"
                        type="date"
                        disabled={!canEditTasks}
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          markDirty();
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="task-due" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Due Date
                      </label>
                      <input
                        id="task-due"
                        type="date"
                        disabled={!canEditTasks}
                        value={dueDate}
                        onChange={(e) => {
                          setDueDate(e.target.value);
                          markDirty();
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="task-est" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Est. Minutes
                      </label>
                      <div className="relative">
                        <Clock className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="task-est"
                          type="number"
                          min={0}
                          max={100000}
                          disabled={!canEditTasks}
                          value={estimatedMinutes}
                          onChange={(e) => {
                            setEstimatedMinutes(e.target.value);
                            markDirty();
                          }}
                          placeholder="60"
                          className="w-full min-h-[40px] pl-8 pr-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-mono-num text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  </div>

                  {canEditTasks && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] mr-1">
                        <Calendar className="w-3 h-3" />
                        Quick due:
                      </span>
                      {[
                        { label: 'Today', value: todayIso },
                        { label: 'Tomorrow', value: tomorrowIso },
                        { label: 'Next week', value: nextWeekIso },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setDueDate(preset.value);
                            markDirty();
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            dueDate === preset.value
                              ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                      {dueDate && (
                        <button
                          type="button"
                          onClick={() => {
                            setDueDate('');
                            markDirty();
                          }}
                          className="px-2 py-1 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Cover Color & Recurrence */}
                <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                  <div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] mb-2">
                      <Palette className="w-3.5 h-3.5" />
                      Card Cover Accent
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {COVER_COLORS.map((hex) => (
                        <button
                          key={hex || 'none'}
                          type="button"
                          disabled={!canEditTasks}
                          onClick={() => {
                            setCoverColor(hex);
                            markDirty();
                          }}
                          aria-label={hex ? `Cover color ${hex}` : 'No cover color'}
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center text-[10px] transition-transform ${
                            coverColor === hex
                              ? 'scale-110 ring-2 ring-[var(--text-primary)] border-transparent'
                              : 'border-[var(--border-strong)] opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: hex || 'var(--bg-surface)' }}
                        >
                          {!hex && '—'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="task-recurrence"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      Recurring Schedule
                    </label>
                    <select
                      id="task-recurrence"
                      disabled={!canEditTasks}
                      value={recurrence}
                      onChange={(e) => {
                        setRecurrence(e.target.value as TaskRecurrence);
                        markDirty();
                      }}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="none">Does not repeat</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                {/* Time Tracking summary */}
                {!createMode && existingTask && (
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                    <div className="flex items-center gap-2.5">
                      <Timer className="w-4 h-4 text-[var(--accent-text)]" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">Time Tracked</p>
                        <p className="text-xs font-mono-num text-[var(--text-muted)]">
                          {liveTrackedSec > 0 ? formatTrackedDuration(liveTrackedSec) : '0s logged'}
                        </p>
                      </div>
                    </div>
                    {canEditTasks && (
                      <button
                        type="button"
                        onClick={() => void toggleTaskTimer(existingTask.id)}
                        className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          existingTask.timerRunningSince
                            ? 'bg-[var(--color-danger)] text-white'
                            : 'accent-gradient-bg text-white'
                        }`}
                      >
                        {existingTask.timerRunningSince ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>Stop Timer</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Start Timer</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Assignees */}
                <div>
                  <span className="block text-xs font-medium text-[var(--text-secondary)] mb-2">Assignees</span>
                  <div className="flex flex-wrap gap-2">
                    {membersList.map((m) => {
                      const selected = assignees.includes(m.uid);
                      return (
                        <button
                          key={m.uid}
                          type="button"
                          disabled={!canEditTasks}
                          onClick={() => toggleAssignee(m.uid)}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                            selected
                              ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Avatar name={m.displayName} src={m.photoURL} size="xs" />
                          <span>{m.displayName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="task-labels" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Labels (comma separated)
                  </label>
                  <input
                    id="task-labels"
                    type="text"
                    disabled={!canEditTasks}
                    value={labelsInput}
                    onChange={(e) => {
                      setLabelsInput(e.target.value);
                      markDirty();
                    }}
                    placeholder="Frontend, Security, Release"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
                  />
                </div>

                {/* Blocked By Dependencies */}
                {candidateBlockers.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <Lock className="w-3.5 h-3.5 text-[var(--color-danger)]" />
                        Blocked by ({blockedBy.length})
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">Select prerequisite tasks</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {candidateBlockers.slice(0, 20).map((cand) => {
                        const checked = blockedBy.includes(cand.id);
                        const candDone = doneColIds.has(cand.columnId);
                        return (
                          <label
                            key={cand.id}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-medium'
                                : 'hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                disabled={!canEditTasks}
                                checked={checked}
                                onChange={() => toggleBlockedBy(cand.id)}
                                className="w-3.5 h-3.5 accent-[var(--accent-indigo)]"
                              />
                              <span className={`truncate ${candDone ? 'line-through opacity-65' : ''}`}>
                                {cand.title}
                              </span>
                            </span>
                            <span className="text-[10px] font-mono-num text-[var(--text-muted)] shrink-0">
                              {cand.status}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="task-desc" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Description
                  </label>
                  <textarea
                    id="task-desc"
                    rows={4}
                    disabled={!canEditTasks}
                    maxLength={5000}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      markDirty();
                    }}
                    placeholder="Acceptance criteria, context, and implementation notes..."
                    className="w-full p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] resize-y"
                  />
                </div>

                {/* Attachments */}
                <div className="p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-2.5">
                  <span className="block text-xs font-semibold text-[var(--text-primary)]">
                    Links & Attachments ({attachments.length})
                  </span>
                  {attachments.map((att) => (
                    <div key={att.id} className="flex items-center justify-between gap-2 text-xs">
                      <a
                        href={sanitizeSafeUrl(att.url) || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[var(--accent-text)] font-medium hover:underline truncate"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{att.name}</span>
                      </a>
                      {canEditTasks && (
                        <button
                          type="button"
                          onClick={() => {
                            setAttachments((prev) => prev.filter((a) => a.id !== att.id));
                            markDirty();
                          }}
                          aria-label={`Remove ${att.name}`}
                          className="text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {canEditTasks && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={newAttachmentName}
                        onChange={(e) => setNewAttachmentName(e.target.value)}
                        placeholder="Spec name..."
                        className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="url"
                        value={newAttachmentUrl}
                        onChange={(e) => setNewAttachmentUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        onClick={handleAddAttachment}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Attach
                      </button>
                    </div>
                  )}
                </div>
              </form>
            )}

            {activeTab === 'subtasks' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Checklist ({doneCount}/{subtasks.length} completed)
                    </span>
                    <span className="font-mono-num text-[var(--text-muted)]">{subtaskPct}%</span>
                  </div>
                  {subtasks.length > 0 && (
                    <div className="h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${subtaskPct}%`,
                          background: subtaskPct === 100 ? 'var(--color-success)' : 'var(--accent-gradient)',
                        }}
                      />
                    </div>
                  )}

                  {subtasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] py-2">
                      Break this task into smaller verifiable steps.
                    </p>
                  ) : (
                    <div className="space-y-1.5 pt-1">
                      {subtasks.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                        >
                          <button
                            type="button"
                            disabled={!canEditTasks}
                            onClick={() => {
                              setSubtasks((prev) =>
                                prev.map((item) =>
                                  item.id === s.id ? { ...item, completed: !item.completed } : item
                                )
                              );
                              markDirty();
                            }}
                            className="flex items-center gap-2.5 text-left text-sm text-[var(--text-primary)] flex-1 min-w-0"
                          >
                            {s.completed ? (
                              <CheckSquare className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                            )}
                            <span className={s.completed ? 'line-through text-[var(--text-muted)]' : ''}>
                              {s.title}
                            </span>
                          </button>
                          {canEditTasks && (
                            <button
                              type="button"
                              onClick={() => {
                                setSubtasks((prev) => prev.filter((item) => item.id !== s.id));
                                markDirty();
                              }}
                              aria-label={`Delete subtask ${s.title}`}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {canEditTasks && (
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubtask();
                          }
                        }}
                        placeholder="Add a subtask..."
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        onClick={handleAddSubtask}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl accent-gradient-bg text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'comments' && !createMode && existingTask && (
              <div className="space-y-4">
                {comments.length === 0 ? (
                  <EmptyState
                    variant="comments"
                    title="No comments yet"
                    description="Share progress, ask questions, or @mention a teammate."
                  />
                ) : (
                  <div className="space-y-3">
                    {comments.map((c) => {
                      const isMine =
                        user?.uid === c.authorId ||
                        (activeProject.id === SAMPLE_PROJECT_ID && c.authorId === 'sample_maya' && !user);
                      const isEditing = editingCommentId === c.id;
                      return (
                        <div
                          key={c.id}
                          className="p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar name={c.authorName} src={c.authorPhoto} size="xs" />
                              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                {c.authorName}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
                                {formatRelativeTime(c.createdAt)}
                                {c.edited ? ' · edited' : ''}
                              </span>
                            </div>
                            {isMine && canEditTasks && !isEditing && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(c.id);
                                    setEditingCommentText(c.body);
                                  }}
                                  aria-label="Edit comment"
                                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteComment(existingTask.id, c.id)}
                                  aria-label="Delete comment"
                                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-danger)]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {isEditing ? (
                            <div className="space-y-2">
                              <textarea
                                rows={2}
                                value={editingCommentText}
                                onChange={(e) => setEditingCommentText(e.target.value)}
                                className="w-full p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent-indigo)] text-xs text-[var(--text-primary)]"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (editingCommentText.trim()) {
                                      await editComment(
                                        existingTask.id,
                                        c.id,
                                        editingCommentText.trim(),
                                        extractMentions(editingCommentText)
                                      );
                                    }
                                    setEditingCommentId(null);
                                  }}
                                  className="px-3 py-1 rounded-lg text-xs font-semibold text-white accent-gradient-bg"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCommentId(null)}
                                  className="px-3 py-1 rounded-lg text-xs text-[var(--text-secondary)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                              {c.body}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {REACTION_EMOJIS.map((emoji) => {
                              const reactors = c.reactions[emoji] || [];
                              const reacted = user ? reactors.includes(user.uid) : false;
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  disabled={!canEditTasks}
                                  onClick={() => void handleReactionClick(c, emoji)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs border transition-colors ${
                                    reacted
                                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  {reactors.length > 0 && (
                                    <span className="font-mono-num text-[11px]">{reactors.length}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {canEditTasks && (
                  <form onSubmit={handleSubmitComment} className="relative space-y-2 pt-2">
                    {mentionQuery !== null && (
                      <div className="absolute bottom-full mb-1 left-0 w-64 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] py-1 z-20">
                        {membersList
                          .filter((m) => m.displayName.toLowerCase().includes(mentionQuery))
                          .slice(0, 5)
                          .map((m) => (
                            <button
                              key={m.uid}
                              type="button"
                              onClick={() => insertMention(m.displayName)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                            >
                              <Avatar name={m.displayName} src={m.photoURL} size="xs" />
                              <span>{m.displayName}</span>
                            </button>
                          ))}
                      </div>
                    )}

                    <div className="flex items-end gap-2">
                      <Avatar
                        name={profile?.displayName || user?.displayName || 'You'}
                        src={profile?.photoURL || user?.photoURL || undefined}
                        size="sm"
                      />
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={commentDraft}
                          maxLength={2000}
                          onChange={(e) => handleCommentInput(e.target.value)}
                          placeholder="Write a comment... type @ to mention"
                          className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Send comment"
                          className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-white accent-gradient-bg hover:opacity-95"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="space-y-3">
                {taskActivity.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)]">No recorded activity for this task yet.</p>
                ) : (
                  taskActivity.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start gap-3 p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]"
                    >
                      <Avatar name={entry.actorName} src={entry.actorPhoto} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[var(--text-primary)]">
                          <span className="font-semibold">{entry.actorName}</span> · {entry.action}
                        </p>
                        {entry.details && (
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">{entry.details}</p>
                        )}
                        <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
                          {formatRelativeTime(entry.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3 bg-[var(--bg-surface)]">
            {!createMode && existingTask && canEditTasks ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete task</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {createMode ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    Cancel
                  </button>
                  {canEditTasks && (
                    <button
                      type="submit"
                      form="task-drawer-form"
                      disabled={creating || !title.trim()}
                      className="min-h-[40px] px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 disabled:opacity-60"
                    >
                      {creating ? 'Creating...' : 'Create task'}
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleClose()}
                  className="min-h-[40px] px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this task?"
        description={`"${existingTask?.title}" will be deleted from ${activeProject.name}. You can undo right after deleting.`}
        confirmLabel="Delete task"
        onConfirm={async () => {
          if (existingTask) {
            pendingDirtyRef.current = false;
            setConfirmDeleteOpen(false);
            await deleteTask(existingTask.id);
          }
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
};
