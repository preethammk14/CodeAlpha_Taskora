/**
 * Date formatting and deadline classification helpers.
 */

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

export function formatRelativeTime(value: unknown): string {
  const date = toDate(value);
  if (!date) return 'just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function toInputDateValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isTaskOverdue(dueDate?: string, isDone?: boolean): boolean {
  if (!dueDate || isDone) return false;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return startOfDay(due).getTime() < startOfDay(new Date()).getTime();
}

export function isDueToday(dueDate?: string): boolean {
  if (!dueDate) return false;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return startOfDay(due).getTime() === startOfDay(new Date()).getTime();
}

export function isDueWithin24Hours(dueDate?: string, isDone?: boolean): boolean {
  if (!dueDate || isDone) return false;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const diff = due.getTime() - Date.now();
  return diff >= 0 && diff <= 24 * 60 * 60 * 1000;
}

export function isDueThisWeek(dueDate?: string): boolean {
  if (!dueDate) return false;
  const due = startOfDay(new Date(dueDate));
  if (Number.isNaN(due.getTime())) return false;
  const today = startOfDay(new Date());
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);
  return due.getTime() > today.getTime() && due.getTime() <= nextWeek.getTime();
}

export function addDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
