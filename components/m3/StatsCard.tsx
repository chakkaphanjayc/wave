///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

/**
 * Material Design 3 Stats Card Component
 * Used in dashboards to display KPI metrics
 */

import { ReactNode } from 'react';
import { M3Card, M3CardContent } from './Card';
import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react';
import { cn } from '@/lib/utils';

interface M3StatsCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: number;
  trendLabel?: string;
  iconColor?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'error';
}

const iconColorClasses = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  success: 'bg-success-container text-on-success-container',
  error: 'bg-error-container text-on-error-container',
};

export function M3StatsCard({
  title,
  value,
  icon,
  trend,
  trendLabel,
  iconColor = 'primary',
}: M3StatsCardProps) {
  return (
    <M3Card variant="filled" className="hover:shadow-elevation-1 transition-shadow">
      <M3CardContent className="space-y-4">
        {/* Header with icon and trend */}
        <div className="flex items-start justify-between">
          <div className={cn(
            'w-12 h-12 rounded-xl flex items-center justify-center',
            iconColorClasses[iconColor]
          )}>
            {icon}
          </div>
          
          {trend !== undefined && (
            <div className={cn(
              'flex items-center gap-1 px-2 py-1 rounded-full text-label-small font-medium',
              trend >= 0 
                ? 'bg-success-container text-on-success-container' 
                : 'bg-error-container text-on-error-container'
            )}>
              {trend >= 0 ? (
                <IconTrendingUp size={14} />
              ) : (
                <IconTrendingDown size={14} />
              )}
              <span>{Math.abs(trend).toFixed(1)}%</span>
            </div>
          )}
        </div>

        {/* Value and Title */}
        <div className="space-y-1">
          <div className="text-headline-small font-normal text-on-surface">
            {value}
          </div>
          <div className="text-body-medium text-on-surface-variant">
            {title}
          </div>
          {trendLabel && (
            <div className="text-label-small text-on-surface-variant">
              {trendLabel}
            </div>
          )}
        </div>
      </M3CardContent>
    </M3Card>
  );
}
