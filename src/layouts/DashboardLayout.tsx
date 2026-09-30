import { Suspense, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { usePageMeta } from '@/lib/seo';
import { LoadingSpinner } from '@/components/ui';

export interface DashNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

/** Shared shell for seller, admin and account areas: sidebar on desktop, scrollable tabs on mobile. */
export function DashboardLayout({
  title,
  subtitle,
  items,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  items: DashNavItem[];
  footer?: ReactNode;
}) {
  usePageMeta({ title, noIndex: true });
  const link = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-text',
    );
  return (
    <div className="container-app py-6 lg:py-10">
      <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
        <aside className="mb-6 lg:mb-0">
          <div className="mb-4 hidden lg:block">
            <p className="text-faint text-xs font-semibold tracking-wider uppercase">{title}</p>
            {subtitle && <div className="text-muted mt-1 text-sm">{subtitle}</div>}
          </div>
          <nav
            aria-label={title}
            className="-mx-4 scrollbar-none overflow-x-auto px-4 lg:mx-0 lg:px-0"
          >
            <ul className="flex gap-1 lg:flex-col">
              {items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} className={link}>
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          {footer && <div className="mt-6 hidden lg:block">{footer}</div>}
        </aside>
        <div className="min-w-0">
          <Suspense fallback={<LoadingSpinner className="min-h-[40vh]" />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
        {description && <p className="text-muted mt-1 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
