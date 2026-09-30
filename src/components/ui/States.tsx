import type { ReactNode } from 'react';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'border-border-strong bg-surface flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center',
        className,
      )}
    >
      {icon && (
        <div className="bg-surface-2 text-muted mb-4 flex size-12 items-center justify-center rounded-full [&_svg]:size-6">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="text-muted mt-1 max-w-sm text-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title,
  className,
}: {
  error?: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}) {
  const network = error instanceof ApiError && error.isNetwork;
  const message = error instanceof ApiError ? error.message : 'We could not load this content.';
  return (
    <div
      role="alert"
      className={cn(
        'border-border bg-surface flex flex-col items-center justify-center rounded-xl border px-6 py-12 text-center',
        className,
      )}
    >
      <div className="bg-danger-soft text-danger mb-4 flex size-12 items-center justify-center rounded-full">
        {network ? (
          <WifiOff className="size-6" aria-hidden="true" />
        ) : (
          <AlertTriangle className="size-6" aria-hidden="true" />
        )}
      </div>
      <h3 className="text-base font-semibold">
        {title ?? (network ? 'You appear to be offline' : 'Something went wrong')}
      </h3>
      <p className="text-muted mt-1 max-w-sm text-sm">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
