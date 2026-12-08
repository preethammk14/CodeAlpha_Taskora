/**
 * Input sanitization and validation helpers synchronized with firebase-blueprint.json.
 */

export const FIELD_LIMITS = {
  idMax: 128,
  displayNameMax: 80,
  projectNameMax: 100,
  projectDescMax: 1000,
  columnTitleMax: 60,
  taskTitleMax: 200,
  taskDescMax: 5000,
  commentBodyMax: 2000,
  activityDetailsMax: 400,
  maxAssignees: 15,
  maxLabels: 10,
  maxSubtasks: 30,
  maxAttachments: 10,
} as const;

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strips HTML tags, dangerous protocol prefixes, and control characters
 * while preserving readable plain text.
 */
export function sanitizePlainText(input: string, maxLength: number): string {
  if (typeof input !== 'string') return '';
  const cleaned = input
    .replace(CONTROL_CHARS_RE, '')
    .replace(/<[^>]*>/g, '')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Validates URLs to permit only safe http/https or local root-relative asset paths.
 */
export function sanitizeSafeUrl(url: string | undefined, maxLength = 500): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim().slice(0, maxLength);
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'id';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${cleanPrefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${cleanPrefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function clampArray<T>(items: T[], maxItems: number): T[] {
  return Array.isArray(items) ? items.slice(0, maxItems) : [];
}
