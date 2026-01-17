///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Material Design 3 Button Component
 * 
 * Variants:
 * - filled: High emphasis (primary actions)
 * - tonal: Medium emphasis (secondary actions)
 * - outlined: Medium emphasis with border
 * - text: Low emphasis (tertiary actions)
 * - elevated: Filled with elevation
 * 
 * @see https://m3.material.io/components/buttons
 */

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated';
export type ButtonSize = 'small' | 'medium' | 'large';

interface M3ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const buttonVariants = {
  filled: 'bg-primary text-on-primary hover:shadow-elevation-1 active:shadow-none disabled:bg-on-surface/[0.12] disabled:text-on-surface/[0.38]',
  tonal: 'bg-secondary-container text-on-secondary-container hover:shadow-elevation-1 active:shadow-none disabled:bg-on-surface/[0.12] disabled:text-on-surface/[0.38]',
  outlined: 'border border-outline text-primary hover:bg-primary/[0.08] active:bg-primary/[0.12] disabled:border-on-surface/[0.12] disabled:text-on-surface/[0.38]',
  text: 'text-primary hover:bg-primary/[0.08] active:bg-primary/[0.12] disabled:text-on-surface/[0.38]',
  elevated: 'bg-surface-containerLow text-primary shadow-elevation-1 hover:shadow-elevation-2 active:shadow-elevation-1 disabled:bg-on-surface/[0.12] disabled:text-on-surface/[0.38] disabled:shadow-none',
};

const buttonSizes = {
  small: 'h-8 px-3 text-label-small',
  medium: 'h-10 px-6 text-label-large',
  large: 'h-12 px-8 text-label-large',
};

export const M3Button = forwardRef<HTMLButtonElement, M3ButtonProps>(
  (
    {
      variant = 'filled',
      size = 'medium',
      fullWidth = false,
      icon,
      iconPosition = 'left',
      className,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          // Base styles
          'inline-flex items-center justify-center gap-2 rounded-full',
          'font-medium tracking-wide',
          'transition-all duration-200',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          'disabled:cursor-not-allowed disabled:shadow-none',
          // Variant styles
          buttonVariants[variant],
          // Size styles
          buttonSizes[size],
          // Width
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {icon && iconPosition === 'left' && <span className="w-4 h-4">{icon}</span>}
        {children}
        {icon && iconPosition === 'right' && <span className="w-4 h-4">{icon}</span>}
      </button>
    );
  }
);

M3Button.displayName = 'M3Button';
