import { useState } from 'react';
import { Users } from 'lucide-react';

interface AvatarProps {
  name: string;
  photoURL?: string;
  isGroup?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-11 h-11 text-sm',
} as const;

export function Avatar({
  name,
  photoURL,
  isGroup = false,
  size = 'md',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (isGroup) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 font-semibold`}
        aria-hidden="true"
      >
        <Users className="w-4 h-4" />
      </div>
    );
  }

  if (photoURL && !imgError) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 font-semibold tracking-tight`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
