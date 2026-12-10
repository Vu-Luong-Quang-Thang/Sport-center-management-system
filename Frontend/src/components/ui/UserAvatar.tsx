import { useEffect, useState, type CSSProperties } from 'react';
import { getInitials } from '@/lib/formatters';

const AVATAR_BG_CLASSES = [
  'bg-emerald-600',
  'bg-sky-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-teal-600',
  'bg-slate-700',
] as const;

function pickAvatarBg(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_BG_CLASSES[Math.abs(hash) % AVATAR_BG_CLASSES.length];
}

export interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

export function UserAvatar({
  src,
  name,
  size = 'md',
  className = '',
  style,
  onClick,
  ariaLabel,
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const trimmedSrc = src?.trim() ?? '';
  const showImage =
    trimmedSrc.length > 0 && !imgFailed && !trimmedSrc.includes('ui-avatars.com');

  const baseClasses = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold text-white select-none ${SIZE_CLASSES[size]} ${className}`;
  const initials = getInitials(name, '?');
  const bgClass = pickAvatarBg(name || 'SmartGym');

  const content = showImage ? (
    <img
      src={trimmedSrc}
      alt={name}
      width={40}
      height={40}
      className="h-full w-full object-cover"
      onError={() => setImgFailed(true)}
    />
  ) : (
    <span aria-hidden="true">{initials}</span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? name}
        title={name}
        style={style}
        className={`${baseClasses} ${showImage ? '' : bgClass} transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      title={name}
      style={style}
      className={`${baseClasses} ${showImage ? '' : bgClass}`}
    >
      {content}
    </div>
  );
}
