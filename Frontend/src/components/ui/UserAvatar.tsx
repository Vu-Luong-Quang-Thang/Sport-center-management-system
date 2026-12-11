import { useEffect, useState } from 'react';
import { getInitials } from '@/lib/formatters';

export interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

const AVATAR_PALETTE = [
  'bg-emerald-600 text-white',
  'bg-slate-800 text-emerald-300',
  'bg-sky-600 text-white',
  'bg-indigo-600 text-white',
  'bg-amber-600 text-white',
  'bg-cyan-700 text-white',
] as const;

function pickAvatarColor(name: string): string {
  if (!name) return AVATAR_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function UserAvatar({
  src,
  name,
  size = 'md',
  className = '',
  onClick,
  ariaLabel,
}: UserAvatarProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  const safeName = name?.trim() || 'SmartGym';
  const showImage = Boolean(src && src.trim().length > 0 && !imageError);
  const sizeClass = SIZE_CLASSES[size];
  const colorClass = showImage ? 'bg-slate-100' : pickAvatarColor(safeName);

  const sharedClasses = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold tracking-tight select-none ring-1 ring-slate-900/10 ${sizeClass} ${colorClass} ${className}`;

  const content = showImage ? (
    <img
      src={src!}
      alt={`Ảnh đại diện ${safeName}`}
      onError={() => setImageError(true)}
      className="h-full w-full object-cover"
    />
  ) : (
    <span aria-hidden="true">{getInitials(safeName)}</span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? safeName}
        className={`${sharedClasses} transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={sharedClasses} aria-label={showImage ? undefined : safeName}>
      {content}
    </div>
  );
}
