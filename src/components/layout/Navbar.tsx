import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { qk } from '@/lib/queryClient';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCart } from '@/hooks/useCart';
import { useCategories } from '@/hooks/useCategories';
import { messageService } from '@/services/messages';
import { Avatar, Button, ButtonLink, Dropdown, type DropdownItem } from '@/components/ui';
import { CategoryIcon } from '@/components/product/CategoryIcon';
import { SearchBar } from '@/components/product/SearchBar';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

function CountBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span
      className="bg-primary text-primary-fg tabular absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[11px] font-semibold"
      aria-label={`${count} ${label}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function IconLink({
  to,
  label,
  children,
  count,
}: {
  to: string;
  label: string;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <NavLink
      to={to}
      aria-label={label}
      className={({ isActive }) =>
        cn(
          'text-text hover:bg-surface-2 relative inline-flex size-10 items-center justify-center rounded-xl transition-[background-color,color,transform] duration-200 hover:-translate-y-0.5',
          isActive && 'bg-primary-soft text-primary',
        )
      }
    >
      {children}
      {count !== undefined && <CountBadge count={count} label={label.toLowerCase()} />}
    </NavLink>
  );
}

function CategoriesMenu() {
  const { data } = useCategories();
  const navigate = useNavigate();
  const items: DropdownItem[] = (data ?? []).map((c) => ({
    label: c.name,
    icon: <CategoryIcon name={c.icon} className="text-muted size-4" />,
    onSelect: () => navigate(`/marketplace?category=${c.slug}`),
  }));
  if (!items.length) return null;
  return (
    <Dropdown
      label="Browse categories"
      align="left"
      items={items}
      trigger={
        <span className="text-muted hover:bg-surface-2 hover:text-text inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-medium transition-colors">
          Categories <ChevronDown className="size-4" />
        </span>
      }
    />
  );
}

export function useUnreadMessages() {
  const { user } = useAuth();
  return (
    useQuery({
      queryKey: qk.unread,
      queryFn: messageService.unread,
      enabled: Boolean(user),
      refetchInterval: 60_000,
    }).data ?? 0
  );
}

export function Navbar() {
  const { user, isSeller, isAdmin, logout } = useAuth();
  const { data: cart } = useCart();
  const unread = useUnreadMessages();
  const navigate = useNavigate();
  const [mobileSearch, setMobileSearch] = useState(false);

  const accountItems: DropdownItem[] = [
    { label: 'My account', icon: <User className="size-4" />, to: '/account' },
    { label: 'Orders', icon: <Package className="size-4" />, to: '/orders' },
    { label: 'Favorites', icon: <Heart className="size-4" />, to: '/favorites' },
    { label: 'Messages', icon: <MessageCircle className="size-4" />, to: '/messages' },
    ...(isSeller
      ? [
          {
            label: 'Seller dashboard',
            icon: <Store className="size-4" />,
            to: '/seller',
            separatorBefore: true,
          },
        ]
      : []),
    ...(isAdmin ? [{ label: 'Admin', icon: <Shield className="size-4" />, to: '/admin' }] : []),
    {
      label: 'Settings',
      icon: <Settings className="size-4" />,
      to: '/account/security',
      separatorBefore: true,
    },
    {
      label: 'Sign out',
      icon: <LogOut className="size-4" />,
      danger: true,
      onSelect: async () => {
        await logout();
        navigate('/');
      },
    },
  ];

  const navLink = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-surface-2 hover:text-text',
      isActive ? 'text-text' : 'text-muted',
    );

  return (
    <header className="border-border bg-bg/85 supports-[backdrop-filter]:bg-bg/75 sticky top-0 z-40 border-b backdrop-blur-md">
      <a
        href="#main"
        className="focus:bg-surface sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:shadow-md"
      >
        Skip to content
      </a>
      <div className="container-app flex h-16 items-center gap-3">
        <Logo className="mr-1 shrink-0" />
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          <NavLink to="/marketplace" className={navLink}>
            Marketplace
          </NavLink>
          <CategoriesMenu />
        </nav>

        <SearchBar className="mx-2 hidden flex-1 md:block lg:mx-8" />
        <div className="flex-1 md:hidden" />

        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Search"
            onClick={() => setMobileSearch(true)}
          >
            <Search className="size-5" />
          </Button>
          <ButtonLink
            to={isSeller ? '/seller/products/new' : '/sell'}
            variant="ghost"
            size="md"
            className="text-muted hover:text-text hidden md:inline-flex"
          >
            <Store className="size-4" /> Sell
          </ButtonLink>
          <div className="hidden md:flex">
            <ThemeToggle />
          </div>
          {user && (
            <>
              <span className="hidden md:inline-flex">
                <IconLink to="/favorites" label="Favorites">
                  <Heart className="size-5" />
                </IconLink>
              </span>
              <IconLink to="/messages" label="Messages" count={unread}>
                <MessageCircle className="size-5" />
              </IconLink>
            </>
          )}
          <span className="hidden md:inline-flex">
            <IconLink to="/cart" label="Cart" count={cart?.itemCount ?? 0}>
              <ShoppingBag className="size-5" />
            </IconLink>
          </span>
          {user ? (
            <div className="ml-1 hidden md:block">
              <Dropdown
                label="Account menu"
                items={accountItems}
                header={
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="text-muted truncate text-xs">{user.email}</p>
                  </div>
                }
                trigger={<Avatar name={user.name} src={user.avatarUrl} size="sm" />}
              />
            </div>
          ) : (
            <div className="ml-1 hidden items-center gap-2 md:flex">
              <ButtonLink to="/login" variant="ghost">
                Sign in
              </ButtonLink>
              <ButtonLink to="/register">Get started</ButtonLink>
            </div>
          )}
          {isAdmin && (
            <ButtonLink
              to="/admin"
              variant="ghost"
              size="icon"
              className="hidden xl:inline-flex"
              aria-label="Admin dashboard"
            >
              <LayoutDashboard className="size-5" />
            </ButtonLink>
          )}
        </div>
      </div>

      {mobileSearch && (
        <div className="border-border bg-bg absolute inset-x-0 top-0 z-50 flex h-16 items-center gap-2 border-b px-4 md:hidden">
          <SearchBar className="flex-1" autoFocus onSubmitted={() => setMobileSearch(false)} />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close search"
            onClick={() => setMobileSearch(false)}
          >
            <X className="size-5" />
          </Button>
        </div>
      )}
    </header>
  );
}
