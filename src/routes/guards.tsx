import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '@shared/constants';
import { LoadingSpinner } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';

/** Redirects anonymous visitors to /login, remembering where they were going. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingSpinner label="Checking your session…" className="min-h-[50vh]" />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children ?? <Outlet />;
}

/** UI-level role gate. The API enforces the same rules independently. */
export function RequireRole({ roles, children }: { roles: Role[]; children?: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/403" replace />;
  return children ?? <Outlet />;
}

export function RequireSeller({ children }: { children?: ReactNode }) {
  const { isSeller } = useAuth();
  if (!isSeller) return <Navigate to="/sell" replace />;
  return children ?? <Outlet />;
}

/** Login/register pages are pointless when already signed in. */
export function GuestOnly({ children }: { children?: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingSpinner className="min-h-[50vh]" />;
  if (user) {
    const next = new URLSearchParams(location.search).get('next');
    return (
      <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : '/'} replace />
    );
  }
  return children ?? <Outlet />;
}
