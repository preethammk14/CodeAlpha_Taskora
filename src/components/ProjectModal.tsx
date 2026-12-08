import React, { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Clock,
  Copy,
  Link2,
  Mail,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { Project, ProjectRole } from '../types/taskora';
import { formatShortDate } from '../utils/date';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';

const PROJECT_COLORS = ['#6366F1', '#8B5CF6', '#EC4899', '#22C55E', '#F59E0B', '#0EA5E9'];
const PROJECT_ICONS = ['Rocket', 'Layers', 'Compass', 'Sparkles', 'Target', 'Cpu'];

const ROLE_PERMISSIONS_MATRIX: Array<{
  capability: string;
  Owner: boolean;
  Admin: boolean;
  Member: boolean;
  Viewer: boolean;
}> = [
  { capability: 'View boards, lists, calendar & timeline', Owner: true, Admin: true, Member: true, Viewer: true },
  { capability: 'Create, edit, comment & track time on tasks', Owner: true, Admin: true, Member: true, Viewer: false },
  { capability: 'Reorder & configure columns and WIP limits', Owner: true, Admin: true, Member: false, Viewer: false },
  { capability: 'Invite, change member roles & publish read-only links', Owner: true, Admin: true, Member: false, Viewer: false },
  { capability: 'Archive or permanently delete project', Owner: true, Admin: false, Member: false, Viewer: false },
];

interface ProjectModalProps {
  open: boolean;
  mode: 'create' | 'settings';
  initialTab?: 'details' | 'members' | 'roles';
  project?: Project | null;
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  mode,
  initialTab = 'details',
  project,
  onClose,
}) => {
  const { user } = useAuth();
  const {
    createProject,
    editProject,
    deleteProject,
    invites,
    createInvite,
    revokeInvite,
    canManageProject,
  } = useWorkspace();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<'details' | 'members' | 'roles'>(initialTab);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [icon, setIcon] = useState(PROJECT_ICONS[0]);
  const [deadline, setDeadline] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{ uid: string; name: string } | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'Admin' | 'Member' | 'Viewer'>('Member');
  const [expiryHours, setExpiryHours] = useState<string>('168');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(mode === 'settings' ? initialTab : 'details');
    setConfirmDeleteOpen(false);
    setMemberToRemove(null);
    setGeneratedLink('');
    if (mode === 'settings' && project) {
      setName(project.name);
      setDescription(project.description || '');
      setColor(project.color || PROJECT_COLORS[0]);
      setIcon(project.icon || PROJECT_ICONS[0]);
      setDeadline(project.deadline || '');
    } else {
      setName('');
      setDescription('');
      setColor(PROJECT_COLORS[0]);
      setIcon(PROJECT_ICONS[0]);
      setDeadline('');
    }
  }, [open, mode, project, initialTab]);

  useEffect(() => {
    if (!open || confirmDeleteOpen || memberToRemove) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmDeleteOpen, memberToRemove, onClose]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (mode === 'create') {
        await createProject({ name, description, color, icon, deadline: deadline || undefined });
      } else if (project) {
        await editProject(project.id, {
          name,
          description,
          color,
          icon,
          deadline: deadline || undefined,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const hours = expiryHours === 'never' ? null : Number(expiryHours);
    const link = await createInvite(inviteEmail.trim(), inviteRole, hours);
    if (link) {
      setGeneratedLink(link);
      setInviteEmail('');
    }
  };

  const handleCopyLink = async () => {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      pushToast({ type: 'success', title: 'Invite link copied' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ type: 'warning', title: 'Copy manually from the input field' });
    }
  };

  const handleRoleChange = async (memberUid: string, nextRole: ProjectRole) => {
    if (!project || !canManageProject || memberUid === project.ownerId) return;
    const nextMembers = { ...project.members, [memberUid]: nextRole };
    const nextProfiles = {
      ...project.memberProfiles,
      [memberUid]: { ...project.memberProfiles[memberUid], role: nextRole },
    };
    await editProject(project.id, { members: nextMembers, memberProfiles: nextProfiles });
  };

  const handleConfirmRemoveMember = async () => {
    if (!project || !canManageProject || !memberToRemove || memberToRemove.uid === project.ownerId) {
      setMemberToRemove(null);
      return;
    }
    const nextMembers = { ...project.members };
    delete nextMembers[memberToRemove.uid];
    const nextProfiles = { ...project.memberProfiles };
    delete nextProfiles[memberToRemove.uid];
    const nextIds = project.memberIds.filter((id) => id !== memberToRemove.uid);
    await editProject(project.id, {
      members: nextMembers,
      memberIds: nextIds,
      memberProfiles: nextProfiles,
    });
    setMemberToRemove(null);
  };

  const isOwner = Boolean(project && user && project.ownerId === user.uid);

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] backdrop-blur-xs p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] overflow-hidden max-h-[90vh] flex flex-col"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
            <h2 id="project-modal-title" className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {mode === 'create' ? 'Create new project' : 'Project settings & team'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {mode === 'settings' && (
            <div className="flex items-center gap-2 px-6 pt-3 border-b border-[var(--border-hairline)] overflow-x-auto">
              <button
                type="button"
                onClick={() => setTab('details')}
                className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  tab === 'details'
                    ? 'border-[var(--accent-indigo)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => setTab('members')}
                className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  tab === 'members'
                    ? 'border-[var(--accent-indigo)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Team & Invites ({project?.memberIds.length || 1})
              </button>
              <button
                type="button"
                onClick={() => setTab('roles')}
                className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  tab === 'roles'
                    ? 'border-[var(--accent-indigo)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Roles & Permissions</span>
              </button>
            </div>
          )}

          <div className="p-6 overflow-y-auto space-y-5">
            {tab === 'details' && (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label htmlFor="proj-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Project Name
                  </label>
                  <input
                    id="proj-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    required
                    placeholder="e.g. Mobile App v3.0"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="proj-desc" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Description
                  </label>
                  <textarea
                    id="proj-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={1000}
                    placeholder="Scope, key milestones, and goals..."
                    className="w-full p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none resize-none"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-medium text-[var(--text-secondary)] mb-2">Accent Color</span>
                    <div className="flex items-center gap-2">
                      {PROJECT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          aria-label={`Select color ${c}`}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-transform ${
                            color === c ? 'scale-110 ring-2 ring-[var(--text-primary)]' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        >
                          {color === c && <Check className="w-4 h-4 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="proj-deadline" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Target Deadline
                    </label>
                    <input
                      id="proj-deadline"
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[var(--text-secondary)] mb-2">Icon Badge</span>
                  <div className="flex flex-wrap gap-2">
                    {PROJECT_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setIcon(ic)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                          icon === ic
                            ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-hairline)]">
                  {mode === 'settings' && project && isOwner ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await editProject(project.id, { archived: !project.archived });
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>{project.archived ? 'Unarchive' : 'Archive'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : mode === 'create' ? 'Create project' : 'Save changes'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {tab === 'members' && (
              <div className="space-y-6">
                {canManageProject && (
                  <form
                    onSubmit={handleCreateInvite}
                    className="space-y-3 p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <UserPlus className="w-4 h-4 text-[var(--accent-text)]" />
                      <span>Invite teammate or create expiring link</span>
                    </div>
                    <div className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-2">
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="Email (optional)"
                          className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none"
                        />
                      </div>
                      <select
                        aria-label="Invited role"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as 'Admin' | 'Member' | 'Viewer')}
                        className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Member">Member</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                      <select
                        aria-label="Invite link expiry"
                        value={expiryHours}
                        onChange={(e) => setExpiryHours(e.target.value)}
                        className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      >
                        <option value="24">Expires 24h</option>
                        <option value="168">Expires 7d</option>
                        <option value="720">Expires 30d</option>
                        <option value="never">No expiry</option>
                      </select>
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-white accent-gradient-bg whitespace-nowrap"
                      >
                        Generate invite
                      </button>
                    </div>

                    {generatedLink && (
                      <div className="flex items-center gap-2 pt-2">
                        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs text-[var(--text-secondary)] overflow-hidden">
                          <Link2 className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" />
                          <span className="truncate font-mono-num">{generatedLink}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-primary)] hover:opacity-90"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5 text-[var(--color-success)]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    )}
                  </form>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-3">
                    Members ({project?.memberIds.length || 0})
                  </h3>
                  <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
                    {project &&
                      Object.values(project.memberProfiles).map((m) => {
                        const isProjOwner = m.uid === project.ownerId;
                        return (
                          <div key={m.uid} className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-base)]/60">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar name={m.displayName} src={m.photoURL} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                  {m.displayName}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">{project.members[m.uid] || m.role}</p>
                              </div>
                            </div>
                            {canManageProject && !isProjOwner ? (
                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  aria-label={`Role for ${m.displayName}`}
                                  value={project.members[m.uid] || m.role}
                                  onChange={(e) => handleRoleChange(m.uid, e.target.value as ProjectRole)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                                >
                                  <option value="Admin">Admin</option>
                                  <option value="Member">Member</option>
                                  <option value="Viewer">Viewer</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setMemberToRemove({ uid: m.uid, name: m.displayName })}
                                  aria-label={`Remove ${m.displayName}`}
                                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-medium text-[var(--text-muted)]">
                                {isProjOwner ? 'Owner' : project.members[m.uid]}
                              </span>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>

                {invites.filter((i) => i.status === 'pending').length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Pending Invites</h3>
                    <div className="space-y-2">
                      {invites
                        .filter((i) => i.status === 'pending')
                        .map((inv) => {
                          const expired = typeof inv.expiresAtMs === 'number' && inv.expiresAtMs <= Date.now();
                          return (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-base)]/60 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[var(--text-primary)] truncate">
                                  {inv.invitedEmail || 'Shareable invite link'}
                                </p>
                                <p className="text-[var(--text-muted)] flex items-center gap-2">
                                  <span>Role: {inv.role}</span>
                                  {inv.expiresAt && (
                                    <span
                                      className={`inline-flex items-center gap-1 ${
                                        expired ? 'text-[var(--color-danger)] font-semibold' : ''
                                      }`}
                                    >
                                      <Clock className="w-3 h-3" />
                                      {expired ? 'Expired' : `Exp ${formatShortDate(inv.expiresAt)}`}
                                    </span>
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => revokeInvite(inv.id)}
                                className="text-[var(--color-danger)] font-semibold hover:underline shrink-0"
                              >
                                Revoke
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'roles' && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Role permissions are enforced both in the workspace interface and in Cloud Firestore security rules.
                </p>
                <div className="rounded-xl border border-[var(--border-hairline)] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)]">
                        <th className="px-3.5 py-2.5 font-semibold">Capability</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Owner</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Admin</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Member</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Viewer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {ROLE_PERMISSIONS_MATRIX.map((row) => (
                        <tr key={row.capability}>
                          <td className="px-3.5 py-2.5 text-[var(--text-primary)]">{row.capability}</td>
                          {(['Owner', 'Admin', 'Member', 'Viewer'] as const).map((r) => (
                            <td key={r} className="px-3 py-2.5 text-center">
                              {row[r] ? (
                                <Check className="w-4 h-4 text-[var(--color-success)] mx-auto" />
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={project?.isSample ? 'Hide sample project?' : 'Delete project?'}
        description={
          project?.isSample
            ? 'This will hide the Sample Workspace from your sidebar. You can re-enable it anytime in Settings.'
            : `Are you sure you want to permanently delete "${project?.name}"? This action cannot be undone.`
        }
        confirmLabel={project?.isSample ? 'Hide sample project' : 'Delete project'}
        onConfirm={async () => {
          if (project) {
            await deleteProject(project.id);
          }
          setConfirmDeleteOpen(false);
          onClose();
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove team member?"
        description={`Remove ${memberToRemove?.name} from this project? They will lose access to its boards and tasks.`}
        confirmLabel="Remove member"
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />
    </>
  );
};
