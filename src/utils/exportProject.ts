import type { BoardColumn, MemberProfile, TaskItem } from '../types/taskora';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatTrackedDuration(totalSeconds?: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${String(rem).padStart(2, '0')}s`;
  }
  return `${rem}s`;
}

export function exportProjectToCsv(params: {
  projectName: string;
  tasks: TaskItem[];
  columns: BoardColumn[];
  memberProfiles: Record<string, MemberProfile>;
}): void {
  const colMap = new Map(params.columns.map((c) => [c.id, c.title]));
  const headers = [
    'ID',
    'Title',
    'Status',
    'Priority',
    'Assignees',
    'Labels',
    'Start Date',
    'Due Date',
    'Completed At',
    'Subtasks Done',
    'Subtasks Total',
    'Estimated (min)',
    'Tracked Time',
    'Recurrence',
    'Blocked By IDs',
    'Description',
  ];

  const rows = params.tasks.map((task) => {
    const assigneeNames = task.assignees
      .map((uid) => params.memberProfiles[uid]?.displayName || uid)
      .join('; ');
    const doneSub = task.subtasks.filter((s) => s.completed).length;
    return [
      task.id,
      task.title,
      colMap.get(task.columnId) || task.status,
      task.priority,
      assigneeNames,
      task.labels.join('; '),
      task.startDate || '',
      task.dueDate || '',
      task.completedAt || '',
      doneSub,
      task.subtasks.length,
      task.estimatedMinutes ?? '',
      task.trackedSeconds ? formatTrackedDuration(task.trackedSeconds) : '',
      task.recurrence && task.recurrence !== 'none' ? task.recurrence : '',
      (task.blockedBy || []).join('; '),
      task.description,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeName = params.projectName
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'taskora-project';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerProjectPdfPrint(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}
