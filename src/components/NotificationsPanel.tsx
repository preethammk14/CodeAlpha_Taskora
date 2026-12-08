import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Bell,
  CheckCheck,
  Clock,
  MailPlus,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppNotification, Project } from '../types/taskora';
import { formatRelativeTime } from '../utils/date';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { PageHeader } from './PageHeader';

function getNotificationMeta(type: AppNotification['type']) {
  switch (type) {
    case 'assigned':
      return { Icon: UserCheck, color: 'text-[var(--accent-text)]', bg: 'bg-[var(--accent-soft)]' };
    case 'comment':
      return { Icon: MessageSquare, color: 'text-[var(--color-success)]', bg: 'bg-[var(--color-success-bg)]' };
    case 'mentioned':
      return { Icon: AtSign, color: 'text-[var(--accent-pink)]', bg: 'bg-[var(--accent-soft)]' };
    case 'due_soon':
      return { Icon: Clock, color: 'text-[var(--color-warning)]', bg: 'bg-[var(--color-warning-bg)]' };
    case 'invited':
    default:
      return { Icon: MailPlus, color: 'text-[var(--accent-text)]', bg: 'bg-[var(--accent-soft)]' };
  }
}

function resolveActorPhoto(projects: Project[], actorId: string): string | undefined {
  for (const p of projects) {
    const photo = p.memberProfiles?.[actorId]?.photoURL;
    if (photo) return photo;
  }
  return undefined;
}

export const NotificationBell: React.FC = () => {
  const { projects, notifications, unreadCount, markAllRead, openNotificationTarget, setWorkspaceView } =
    useWorkspace();
  const [open, setOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filtered = useMemo(
    () => (filterTab === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filterTab]
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white accent-gradient-bg flex items-center justify-center font-mono-num">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] z-40 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-base)]/60">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  filterTab === tab
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
              </button>
            ))}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-hairline)]">
            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  variant="notifications"
                  title={filterTab === 'unread' ? 'No unread alerts' : 'All caught up'}
                  description="Assignments, @mentions, and upcoming deadlines will appear here."
                />
              </div>
            ) : (
              filtered.slice(0, 5).map((n) => {
                const { Icon, color, bg } = getNotificationMeta(n.type);
                const actorPhoto = resolveActorPhoto(projects, n.actorId);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      openNotificationTarget(n);
                      setOpen(false);
                    }}
                    className={`w-full flex items-start gap-3 text-left px-4 py-3 hover:bg-[var(--bg-surface-elevated)] transition-colors ${
                      !n.read ? 'bg-[var(--accent-soft)]' : ''
                    }`}
                  >
                    <div className="relative shrink-0 mt-0.5">
                      <Avatar name={n.actorName || 'Teammate'} src={actorPhoto} size="sm" />
                      <span
                        className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[var(--bg-surface)] ${bg} ${color}`}
                      >
                        <Icon className="w-2.5 h-2.5" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {n.title}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] font-mono-num shrink-0">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setWorkspaceView('notifications');
              setOpen(false);
            }}
            className="w-full py-2.5 text-xs font-semibold text-center text-[var(--accent-text)] border-t border-[var(--border-hairline)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const { projects, notifications, unreadCount, markAllRead, markRead, openNotificationTarget } =
    useWorkspace();
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');

  const filtered = useMemo(
    () => (filterTab === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filterTab]
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Real-time updates on assignments, comments, mentions, and due-soon reminders."
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              <CheckCheck className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Mark all read ({unreadCount})</span>
            </button>
          ) : undefined
        }
      />

      {/* All / Unread filter tabs */}
      <div className="flex items-center gap-2 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] w-fit">
        {(['all', 'unread'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterTab(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterTab === tab
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          variant="notifications"
          title={filterTab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="When teammates assign tasks, @mention you in comments, or invite you to a project, they will show up in real time."
        />
      ) : (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] divide-y divide-[var(--border-hairline)] overflow-hidden">
          {filtered.map((n) => {
            const { Icon, color, bg } = getNotificationMeta(n.type);
            const actorPhoto = resolveActorPhoto(projects, n.actorId);
            return (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 p-4 transition-colors ${
                  !n.read ? 'bg-[var(--accent-soft)]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => openNotificationTarget(n)}
                  className="flex-1 flex items-start gap-3.5 text-left min-w-0"
                >
                  <div className="relative shrink-0 mt-0.5">
                    <Avatar name={n.actorName || 'Teammate'} src={actorPhoto} size="md" />
                    <span
                      className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-[var(--bg-surface)] ${bg} ${color}`}
                    >
                      <Icon className="w-3 h-3" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)] text-sm">{n.title}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{formatRelativeTime(n.createdAt)}</span>
                      {!n.read && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent-text)] font-semibold">Unread</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">{n.message}</p>
                  </div>
                </button>

                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-surface-elevated)] shrink-0 transition-colors"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
