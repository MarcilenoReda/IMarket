import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { LogoMark } from '@/components/layout/Logo';

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="container-app flex min-h-[calc(100dvh-4rem)] items-start justify-center py-10 sm:items-center">
      <div className="w-full max-w-md">
        <div className="border-border bg-surface rounded-2xl border p-6 shadow-md sm:p-8">
          <LogoMark className="size-10" />
          <h1 className="mt-5 text-2xl font-semibold">{title}</h1>
          {description && <p className="text-muted mt-1.5 text-sm">{description}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="text-muted mt-5 text-center text-sm">{footer}</div>}
      </div>
    </div>
  );
}

export function FormAlert({
  message,
  tone = 'danger',
}: {
  message: string | null;
  tone?: 'danger' | 'success';
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={`mb-5 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ${tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'}`}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
