import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-indigo)] hover:bg-[var(--bg-surface-elevated)] transition-colors ${
        compact ? 'w-full min-h-[38px] px-3 py-2' : 'min-h-[42px] px-4 py-2'
      }`}
    >
      <Download className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
      <span>Install App</span>
    </button>
  );
};
