///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

"use client";

import { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Material Design 3 Navigation Rail
 * Vertical navigation for tablet/desktop layouts
 * 
 * @see https://m3.material.io/components/navigation-rail
 */

interface M3NavigationRailProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function M3NavigationRail({
  children,
  className,
  ...props
}: M3NavigationRailProps) {
  return (
    <nav
      className={cn(
        'flex flex-col',
        'w-20 lg:w-72',
        'bg-surface-container',
        'border-r border-outline-variant',
        'py-4',
        className
      )}
      role="navigation"
      aria-label="Main navigation"
      {...props}
    >
      <div className="flex flex-col gap-1 px-3">
        {children}
      </div>
    </nav>
  );
}

interface M3NavItemProps {
  icon: ReactNode;
  label: string;
  selected?: boolean;
  onClick?: () => void;
  badge?: number;
}

export function M3NavItem({
  icon,
  label,
  selected = false,
  onClick,
  badge,
}: M3NavItemProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-current={selected ? 'page' : undefined}
      className={cn(
        'group relative',
        'flex items-center gap-3',
        'px-4 py-4 lg:py-3',
        'rounded-full',
        'transition-all duration-200',
        'text-label-large font-medium',
        // Selected state
        selected && [
          'bg-secondary-container',
          'text-on-secondary-container',
        ],
        // Unselected state
        !selected && [
          'text-on-surface-variant',
          'hover:bg-secondary-container/[0.08]',
          'active:bg-secondary-container/[0.12]',
        ],
        // Focus state
        'focus-visible:outline focus-visible:outline-2',
        'focus-visible:outline-offset-2',
        'focus-visible:outline-primary'
      )}
    >
      {/* Icon */}
      <span className="w-6 h-6 flex items-center justify-center flex-shrink-0">
        {icon}
      </span>
      
      {/* Label (hidden on mobile, visible on lg+) */}
      <span className="hidden lg:block truncate">
        {label}
      </span>

      {/* Badge */}
      {badge !== undefined && badge > 0 && (
        <span
          className={cn(
            'absolute -top-1 -right-1 lg:static lg:ml-auto',
            'min-w-[20px] h-5 px-1.5',
            'flex items-center justify-center',
            'bg-error text-on-error',
            'rounded-full',
            'text-label-small font-medium'
          )}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}

      {/* Active Indicator (mobile) */}
      {selected && (
        <span className="lg:hidden absolute right-0 w-1 h-8 bg-primary rounded-l-full" />
      )}
    </button>
  );
}

// Divider for navigation sections
export function M3NavDivider() {
  return <hr className="my-2 border-outline-variant" />;
}

// Navigation header (optional)
export function M3NavHeader({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 py-2 text-label-small text-on-surface-variant font-medium uppercase tracking-wide">
      {children}
    </div>
  );
}
