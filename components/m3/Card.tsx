///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Material Design 3 Card Component
 * 
 * Variants:
 * - filled: Default card with surface container background
 * - elevated: Card with shadow elevation
 * - outlined: Card with outline border
 * 
 * @see https://m3.material.io/components/cards
 */

export type CardVariant = 'filled' | 'elevated' | 'outlined';

interface M3CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
}

const cardVariants = {
  filled: 'bg-surface-container',
  elevated: 'bg-surface-containerLow shadow-elevation-1 hover:shadow-elevation-2',
  outlined: 'bg-surface border border-outline-variant',
};

export const M3Card = forwardRef<HTMLDivElement, M3CardProps>(
  ({ variant = 'filled', interactive = false, className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          // Base styles
          'rounded-xl overflow-hidden',
          'transition-shadow duration-200',
          // Variant styles
          cardVariants[variant],
          // Interactive styles
          interactive && 'cursor-pointer hover:shadow-elevation-2',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

M3Card.displayName = 'M3Card';

// Card sub-components
export const M3CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('px-6 py-4', className)} {...props}>
        {children}
      </div>
    );
  }
);

M3CardHeader.displayName = 'M3CardHeader';

export const M3CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('px-6 py-4', className)} {...props}>
        {children}
      </div>
    );
  }
);

M3CardContent.displayName = 'M3CardContent';

export const M3CardActions = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    return (
      <div ref={ref} className={cn('px-6 py-3 flex items-center gap-2', className)} {...props}>
        {children}
      </div>
    );
  }
);

M3CardActions.displayName = 'M3CardActions';
