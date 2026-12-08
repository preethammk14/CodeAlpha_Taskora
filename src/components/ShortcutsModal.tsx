import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Global & Search',
    items: [
      { keys: ['Ctrl / Cmd', 'K'], label: 'Open Command Palette' },
      { keys: ['/'], label: 'Focus workspace search' },
      { keys: ['N'], label: 'Create new task' },
      { keys: ['?'], label: 'Show keyboard shortcuts' },
      { keys: ['Esc'], label: 'Close open modal or palette' },
    ],
  },
  {
    title: 'Quick Navigation',
    items: [
      { keys: ['G', 'D'], label: 'Go to Dashboard' },
      { keys: ['G', 'T'], label: 'Go to My Tasks' },
      { keys: ['G', 'B'], label: 'Go to active Project Board' },
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[var(--overlay-backdrop)] backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-[var(--accent-text)]" />
            <h2 id="shortcuts-modal-title" className="font-display text-lg font-bold text-[var(--text-primary)]">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                {group.title}
              </h3>
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-base)]/60 overflow-hidden">
                {group.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="text-[var(--text-primary)]">{item.label}</span>
                    <div className="flex items-center gap-1.5">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={k}>
                          {idx > 0 && <span className="text-xs text-[var(--text-muted)]">+</span>}
                          <kbd className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-strong)] font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
