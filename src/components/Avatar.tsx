import React, { useState } from 'react';
import { sanitizeSafeUrl } from '../utils/sanitize';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-14 h-14 text-lg',
};

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({ name, src, size = 'sm', className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const safeSrc = sanitizeSafeUrl(src);

  return (
    <span
      title={name}
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 font-semibold select-none bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] ${SIZE_MAP[size]} ${className}`}
    >
      {safeSrc && !imgError ? (
        <img
          src={safeSrc}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </span>
  );
};
