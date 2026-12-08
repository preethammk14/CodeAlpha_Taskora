import React from 'react';
import { AlertCircle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { TaskPriority } from '../types/taskora';

const PRIORITY_STYLES: Record<
  TaskPriority,
  { text: string; colorStyle: string; bgStyle: string; Icon: React.FC<{ className?: string }> }
> = {
  Urgent: {
    text: 'Urgent',
    colorStyle: 'var(--priority-urgent)',
    bgStyle: 'var(--color-danger-bg)',
    Icon: AlertCircle,
  },
  High: {
    text: 'High',
    colorStyle: 'var(--priority-high)',
    bgStyle: 'var(--color-warning-bg)',
    Icon: ArrowUp,
  },
  Medium: {
    text: 'Medium',
    colorStyle: 'var(--priority-medium)',
    bgStyle: 'var(--accent-soft)',
    Icon: Minus,
  },
  Low: {
    text: 'Low',
    colorStyle: 'var(--priority-low)',
    bgStyle: 'var(--bg-surface-elevated)',
    Icon: ArrowDown,
  },
};

export const PriorityBadge: React.FC<{ priority: TaskPriority }> = ({ priority }) => {
  const cfg = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium;
  const Icon = cfg.Icon;
  return (
    <span
      style={{ color: cfg.colorStyle, backgroundColor: cfg.bgStyle }}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold whitespace-nowrap"
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.text}</span>
    </span>
  );
};
