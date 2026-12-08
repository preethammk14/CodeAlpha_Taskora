import React, { useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  CheckSquare,
  Crosshair,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Play,
  Repeat,
  Square,
} from 'lucide-react';
import type { BoardColumn, MemberProfile, TaskItem } from '../types/taskora';
import { formatShortDate, isTaskOverdue } from '../utils/date';
import { formatTrackedDuration } from '../utils/exportProject';
import { Avatar } from './Avatar';
import { PriorityBadge } from './PriorityBadge';

interface TaskCardProps {
  task: TaskItem;
  columns: BoardColumn[];
  memberProfiles: Record<string, MemberProfile>;
  isDoneColumn: boolean;
  isBlocked?: boolean;
  canEdit: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (taskId: string) => void;
  onToggleTimer?: (taskId: string) => void;
  onOpen: (taskId: string) => void;
  onMoveToColumn: (taskId: string, columnId: string) => void;
  onStartFocus: (taskId: string) => void;
  isOverlay?: boolean;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  columns,
  memberProfiles,
  isDoneColumn,
  isBlocked = false,
  canEdit,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onToggleTimer,
  onOpen,
  onMoveToColumn,
  onStartFocus,
  isOverlay = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const timerRunning = Boolean(task.timerRunningSince);

  useEffect(() => {
    if (!timerRunning || isOverlay) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, isOverlay]);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canEdit || isOverlay || selectionMode,
    data: { type: 'task', task },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const overdue = isTaskOverdue(task.dueDate, isDoneColumn);
  const totalSubtasks = task.subtasks.length;
  const doneSubtasks = task.subtasks.filter((s) => s.completed).length;
  const subtaskPct = totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

  const liveElapsedSec = (() => {
    const base = task.trackedSeconds || 0;
    if (!task.timerRunningSince) return base;
    const started = new Date(task.timerRunningSince).getTime();
    if (Number.isNaN(started)) return base;
    return base + Math.max(0, Math.round((nowMs - started) / 1000));
  })();

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`group relative rounded-[var(--radius-md)] bg-[var(--bg-surface)] border overflow-hidden transition-all duration-150 ${
        selected
          ? 'border-[var(--accent-indigo)] ring-2 ring-[var(--accent-indigo)]/30 shadow-[var(--shadow-card)]'
          : isOverlay
          ? 'shadow-[var(--shadow-drag)] rotate-[1.2deg] border-[var(--accent-indigo)]/50'
          : 'border-[var(--border-hairline)] shadow-[var(--shadow-card)] hover:-translate-y-0.5 hover:border-[var(--border-strong)]'
      }`}
    >
      {task.coverColor && (
        <div className="h-1.5 w-full" style={{ backgroundColor: task.coverColor }} />
      )}

      <div className="p-3.5">
        {/* Top row: Selection / Priority + Quick Menu */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div
            {...(canEdit && !isOverlay && !selectionMode ? { ...attributes, ...listeners } : {})}
            className={`flex items-center gap-2 min-w-0 flex-1 ${
              canEdit && !selectionMode ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {selectionMode && onToggleSelect && (
              <input
                type="checkbox"
                checked={selected}
                onChange={() => onToggleSelect(task.id)}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Select ${task.title}`}
                className="w-4 h-4 accent-[var(--accent-indigo)] rounded cursor-pointer shrink-0"
              />
            )}
            <PriorityBadge priority={task.priority} />
            {task.labels.length > 0 && (
              <span className="text-xs text-[var(--text-muted)] truncate">
                · {task.labels.slice(0, 2).join(' · ')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canEdit && onToggleTimer && !isOverlay && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTimer(task.id);
                }}
                title={timerRunning ? 'Pause timer' : 'Start time tracker'}
                aria-label={timerRunning ? `Pause timer for ${task.title}` : `Start timer for ${task.title}`}
                className={`p-1.5 rounded-lg transition-all ${
                  timerRunning
                    ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger)] opacity-100'
                    : 'text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface-elevated)] opacity-0 group-hover:opacity-100 focus:opacity-100'
                }`}
              >
                {timerRunning ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3" />}
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartFocus(task.id);
              }}
              title="Start Focus Mode"
              aria-label={`Focus on ${task.title}`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface-elevated)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>

            {canEdit && (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((v) => !v);
                  }}
                  aria-label={`Task actions for ${task.title}`}
                  aria-expanded={menuOpen}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>

                {menuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 mt-1 w-44 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] py-1.5 z-30"
                  >
                    <p className="px-3 py-1 text-[11px] font-semibold text-[var(--text-muted)]">Move to column</p>
                    {columns.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        disabled={col.id === task.columnId}
                        onClick={() => {
                          onMoveToColumn(task.id, col.id);
                          setMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-40"
                      >
                        {col.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => (selectionMode && onToggleSelect ? onToggleSelect(task.id) : onOpen(task.id))}
          className="w-full text-left focus:outline-none"
        >
          <h4 className="text-sm font-semibold text-[var(--text-primary)] leading-snug line-clamp-2 hover:text-[var(--accent-text)] transition-colors">
            {task.title}
          </h4>
        </button>

        {/* Status pills: Blocked, Recurring, Tracked time */}
        {(isBlocked || (task.recurrence && task.recurrence !== 'none') || liveElapsedSec > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {isBlocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--color-danger-bg)] text-[var(--color-danger)]">
                <Lock className="w-2.5 h-2.5" />
                Blocked
              </span>
            )}
            {task.recurrence && task.recurrence !== 'none' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] capitalize">
                <Repeat className="w-2.5 h-2.5" />
                {task.recurrence}
              </span>
            )}
            {liveElapsedSec > 0 && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono-num font-semibold ${
                  timerRunning
                    ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]'
                    : 'bg-[var(--bg-base)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                }`}
              >
                {timerRunning ? '● ' : ''}
                {formatTrackedDuration(liveElapsedSec)}
              </span>
            )}
          </div>
        )}

        {/* Subtask progress bar */}
        {totalSubtasks > 0 && (
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono-num">
              <span className="inline-flex items-center gap-1">
                <CheckSquare className="w-3 h-3" />
                {doneSubtasks}/{totalSubtasks}
              </span>
              <span>{subtaskPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-base)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${subtaskPct}%`,
                  background: subtaskPct === 100 ? 'var(--color-success)' : 'var(--accent-gradient)',
                }}
              />
            </div>
          </div>
        )}

        {/* Footer metadata */}
        <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs font-mono-num min-w-0">
            {task.dueDate && (
              <span
                className={`inline-flex items-center gap-1 whitespace-nowrap ${
                  overdue ? 'text-[var(--color-danger)] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                <Calendar className="w-3 h-3 shrink-0" />
                <span>{overdue ? `Overdue · ${formatShortDate(task.dueDate)}` : formatShortDate(task.dueDate)}</span>
              </span>
            )}
            {task.commentCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <MessageSquare className="w-3 h-3" />
                {task.commentCount}
              </span>
            )}
            {task.attachmentCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Paperclip className="w-3 h-3" />
                {task.attachmentCount}
              </span>
            )}
          </div>

          <div className="flex items-center -space-x-1.5 shrink-0">
            {task.assignees.slice(0, 3).map((uid) => {
              const m = memberProfiles[uid];
              return (
                <Avatar
                  key={uid}
                  name={m?.displayName || 'Member'}
                  src={m?.photoURL}
                  size="xs"
                  className="ring-2 ring-[var(--bg-surface)]"
                />
              );
            })}
            {task.assignees.length > 3 && (
              <span className="w-6 h-6 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-strong)] text-[10px] font-semibold text-[var(--text-secondary)] flex items-center justify-center ring-2 ring-[var(--bg-surface)]">
                +{task.assignees.length - 3}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
