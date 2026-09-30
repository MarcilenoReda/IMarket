import { NavLink } from 'react-router';
import { Compass, Home, PlusCircle, ShoppingBag, User } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCart } from '@/hooks/useCart';

/** Thumb-reachable bottom navigation for phones — primary actions are always one tap away. */
export function MobileTabBar() {
  const { user, isSeller } = useAuth();
  const { data: cart } = useCart();
  const count = cart?.itemCount ?? 0;
  const tabs = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/marketplace', label: 'Browse', icon: Compass },
    { to: isSeller ? '/seller/products/new' : '/sell', label: 'Sell', icon: PlusCircle },
    { to: '/cart', label: 'Cart', icon: ShoppingBag, count },
    { to: user ? '/account' : '/login', label: user ? 'Account' : 'Sign in', icon: User },
  ];
  return (
    <nav
      aria-label="Mobile"
      className="border-border bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end, count: c }) => (
          <li key={label}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                  isActive ? 'text-primary' : 'text-muted',
                )
              }
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden="true" />
                {c ? (
                  <span
                    className="bg-primary text-primary-fg absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold"
                    aria-label={`${c} items`}
                  >
                    {c}
                  </span>
                ) : null}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
