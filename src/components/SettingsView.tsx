import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Compass, LogOut, Monitor, Moon, Sun, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import type { NotificationPrefs, ThemeMode } from '../types/taskora';
import { Avatar } from './Avatar';
import { PageHeader } from './PageHeader';
import { PWAInstallButton } from './PWAInstallButton';

const AVATAR_PRESETS = [
  '/src/assets/images/avatar_maya_lin_1796653360602.jpg',
  '/src/assets/images/avatar_marcus_vance_1796653362448.jpg',
  '/src/assets/images/avatar_elena_rostova_1796653361568.jpg',
  '/src/assets/images/avatar_dev_patel_1796653361388.jpg',
  '/src/assets/images/avatar_sofia_morales_1796653374271.jpg',
];

function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC = () => {
  const { user, profile, changeThemeAndPersist, updateUserProfile, logout } = useAuth();
  const { themeMode } = useTheme();
  const { pushToast } = useToast();
  const { setTourOpen } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || user?.photoURL || '');
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [showSample, setShowSample] = useState(profile?.showSampleProject ?? true);
  const [prefs, setPrefs] = useState<NotificationPrefs>(
    profile?.notificationPrefs || {
      assigned: true,
      mentioned: true,
      comment: true,
      dueSoon: true,
      invited: true,
    }
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setPhotoURL(profile.photoURL || '');
    setShowSample(profile.showSampleProject);
    if (profile.notificationPrefs) setPrefs(profile.notificationPrefs);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({
        displayName,
        photoURL,
        theme: themeMode,
        showSampleProject: showSample,
        notificationPrefs: prefs,
      });
      pushToast({ type: 'success', title: 'Preferences saved' });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setPhotoURL(dataUrl);
      await updateUserProfile({ photoURL: dataUrl });
      pushToast({ type: 'success', title: 'Profile photo updated' });
      setPhotoPickerOpen(false);
    } catch {
      pushToast({ type: 'error', title: 'Could not load that image' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <PageHeader
        title="Profile & Settings"
        subtitle="Personalize your profile photo, appearance theme, sample workspace, and alert preferences."
      />

      <form
        onSubmit={handleSave}
        className="rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-6 space-y-6"
      >
        {/* Profile Avatar & Name */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={displayName || 'User'} src={photoURL} size="lg" />
              <div>
                <button
                  type="button"
                  onClick={() => setPhotoPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)] transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>Change photo</span>
                </button>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Upload an image or pick a studio portrait
                </p>
              </div>
            </div>

            <div className="space-y-1.5 flex-1">
              <label htmlFor="settings-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={80}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-indigo)] focus:outline-none"
              />
            </div>
          </div>

          {photoPickerOpen && (
            <div className="p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Studio Portraits</span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)]"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    <span>Upload photo</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {AVATAR_PRESETS.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      setPhotoURL(src);
                      setPhotoPickerOpen(false);
                    }}
                    aria-label={`Use studio portrait ${idx + 1}`}
                    className={`rounded-full p-0.5 border-2 transition-colors ${
                      photoURL === src ? 'border-[var(--accent-indigo)]' : 'border-transparent hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Avatar name={`Preset ${idx + 1}`} src={src} size="md" />
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {advancedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>Advanced: custom image URL</span>
                </button>
                {advancedOpen && (
                  <input
                    id="settings-avatar"
                    type="url"
                    maxLength={500}
                    value={photoURL.startsWith('data:') ? '' : photoURL}
                    onChange={(e) => setPhotoURL(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    className="mt-2 w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Appearance (instant update + Firestore sync) */}
        <div className="space-y-2.5 pt-4 border-t border-[var(--border-hairline)]">
          <span className="block text-xs font-semibold text-[var(--text-secondary)]">Appearance</span>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'dark', label: 'Dark', Icon: Moon },
                { id: 'light', label: 'Light', Icon: Sun },
                { id: 'auto', label: 'Auto', Icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; Icon: typeof Moon }>
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => void changeThemeAndPersist(id)}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                  themeMode === id
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Sample Project Toggle */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-hairline)]">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">Show sample project</p>
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)]">
                Sample
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Includes the local Taskora Q2 Launch demo workspace with 26 sample tasks (never written to Firestore).
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Show sample project"
            checked={showSample}
            onChange={(e) => setShowSample(e.target.checked)}
            className="w-5 h-5 accent-[var(--accent-indigo)] cursor-pointer"
          />
        </div>

        {/* Notification Preferences */}
        <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
          <span className="block text-xs font-semibold text-[var(--text-secondary)]">
            Notification Preferences
          </span>
          {(
            [
              { key: 'assigned', label: 'Assigned to a task' },
              { key: 'mentioned', label: 'Mentioned in a comment (@mention)' },
              { key: 'comment', label: 'New comments on your tasks' },
              { key: 'dueSoon', label: 'Due soon reminders (24h)' },
              { key: 'invited', label: 'Project invitations' },
            ] as const
          ).map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-4 text-sm text-[var(--text-primary)] cursor-pointer">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                className="w-4 h-4 accent-[var(--accent-indigo)]"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 disabled:opacity-60 transition-opacity"
          >
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
        </div>
      </form>

      <div className="rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Onboarding & Offline App
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Replay the interactive workspace tour or install Taskora as a standalone desktop/mobile PWA.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)] transition-colors"
          >
            <Compass className="w-4 h-4 text-[var(--accent-text)]" />
            <span>Replay guided tour</span>
          </button>
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
};
