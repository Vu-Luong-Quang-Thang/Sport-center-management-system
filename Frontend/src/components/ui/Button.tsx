import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-[var(--scms-accent)] text-[var(--scms-accent-ink)] font-bold shadow-xs hover:bg-[var(--scms-accent-hover)] active:scale-[0.99]',
  secondary:
    'border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)] font-semibold hover:border-[var(--scms-border-strong)] hover:bg-[var(--scms-surface-alt)] active:scale-[0.99]',
  ghost:
    'border border-transparent bg-transparent text-[var(--scms-text-secondary)] font-medium hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]',
  danger:
    'border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)] font-semibold hover:opacity-90 active:scale-[0.99]',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center rounded-[var(--scms-radius-btn)] whitespace-nowrap transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!loading ? rightIcon : null}
    </button>
  );
}
