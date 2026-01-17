///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Material Design 3 Data Table Component
 * Implements M3 table patterns with proper elevation and states
 * 
 * @see https://m3.material.io/components/data-tables
 */

// Table Container
export const M3Table = forwardRef<HTMLTableElement, HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => {
    return (
      <div className="w-full overflow-auto">
        <table
          ref={ref}
          className={cn('w-full border-collapse', className)}
          {...props}
        />
      </div>
    );
  }
);
M3Table.displayName = 'M3Table';

// Table Head
export const M3TableHead = forwardRef<
  HTMLTableSectionElement,
  HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => {
  return (
    <thead
      ref={ref}
      className={cn(
        'bg-surface-container-high',
        '[&_tr]:border-b [&_tr]:border-outline-variant',
        className
      )}
      {...props}
    />
  );
});
M3TableHead.displayName = 'M3TableHead';

// Table Body
export const M3TableBody = forwardRef<
  HTMLTableSectionElement,
  HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => {
  return (
    <tbody
      ref={ref}
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
});
M3TableBody.displayName = 'M3TableBody';

// Table Footer
export const M3TableFoot = forwardRef<
  HTMLTableSectionElement,
  HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => {
  return (
    <tfoot
      ref={ref}
      className={cn(
        'bg-surface-container-highest border-t-2 border-outline',
        'font-medium text-on-surface',
        className
      )}
      {...props}
    />
  );
});
M3TableFoot.displayName = 'M3TableFoot';

// Table Row
export const M3TableRow = forwardRef<
  HTMLTableRowElement,
  HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => {
  return (
    <tr
      ref={ref}
      className={cn(
        'border-b border-outline-variant',
        'transition-colors duration-200',
        'hover:bg-surface-container-highest/50',
        'data-[state=selected]:bg-secondary-container/20',
        className
      )}
      {...props}
    />
  );
});
M3TableRow.displayName = 'M3TableRow';

// Table Header Cell
export const M3TableHeader = forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => {
  return (
    <th
      ref={ref}
      className={cn(
        'px-6 py-4',
        'text-left align-middle',
        'text-label-large text-on-surface',
        'font-medium',
        '[&:has([role=checkbox])]:pr-0',
        className
      )}
      {...props}
    />
  );
});
M3TableHeader.displayName = 'M3TableHeader';

// Table Cell
export const M3TableCell = forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => {
  return (
    <td
      ref={ref}
      className={cn(
        'px-6 py-4',
        'align-middle',
        'text-body-medium text-on-surface',
        '[&:has([role=checkbox])]:pr-0',
        className
      )}
      {...props}
    />
  );
});
M3TableCell.displayName = 'M3TableCell';
