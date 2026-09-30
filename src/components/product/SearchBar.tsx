import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Global search: submits to /marketplace?q=… (the marketplace page debounces live typing). */
export function SearchBar({
  className,
  autoFocus,
  onSubmitted,
  size = 'md',
}: {
  className?: string;
  autoFocus?: boolean;
  onSubmitted?: () => void;
  size?: 'md' | 'lg';
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const external = location.pathname === '/marketplace' ? (params.get('q') ?? '') : '';
  const [value, setValue] = useState(external);
  // Keep the box in sync when the URL changes elsewhere (React's "adjust state on prop change" pattern).
  const [synced, setSynced] = useState(external);
  if (external !== synced) {
    setSynced(external);
    if (location.pathname === '/marketplace') setValue(external);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(location.pathname === '/marketplace' ? params : undefined);
    if (value.trim()) next.set('q', value.trim());
    else next.delete('q');
    next.delete('page');
    navigate(`/marketplace?${next.toString()}`);
    onSubmitted?.();
  };

  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <label htmlFor={`search-${size}`} className="sr-only">
        Search products
      </label>
      <Search
        className={cn(
          'text-faint pointer-events-none absolute top-1/2 -translate-y-1/2',
          size === 'lg' ? 'left-4 size-5' : 'left-3 size-4',
        )}
        aria-hidden="true"
      />
      <input
        id={`search-${size}`}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus={autoFocus}
        placeholder="Search products, stores, categories…"
        className={cn(
          'border-border-strong bg-surface text-text placeholder:text-faint focus:border-primary focus:ring-primary/20 w-full rounded-full border shadow-sm focus:ring-2 focus:outline-none [&::-webkit-search-cancel-button]:hidden',
          size === 'lg' ? 'h-14 pr-32 pl-12 text-base' : 'h-10 pr-9 pl-9 text-sm',
        )}
      />
      {value && size === 'md' && (
        <button
          type="button"
          onClick={() => setValue('')}
          className="text-faint hover:text-text absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      )}
      {size === 'lg' && (
        <button
          type="submit"
          className="bg-primary text-primary-fg hover:bg-primary-hover absolute top-1/2 right-2 h-10 -translate-y-1/2 rounded-full px-5 text-sm font-medium"
        >
          Search
        </button>
      )}
    </form>
  );
}
