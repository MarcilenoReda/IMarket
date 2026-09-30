import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/** MarketHub mark: a storefront awning over a doorway. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn('size-8', className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <g className="stroke-primary-fg" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M8 13.5 10 8h12l2 5.5" />
        <path d="M8 13.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0" />
        <path d="M9.5 16.5V24h13v-7.5" />
        <path d="M14 24v-4h4v4" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn('flex items-center gap-2 rounded-lg', className)}
      aria-label="MarketHub home"
    >
      <LogoMark />
      <span className="font-display text-lg font-semibold tracking-tight">MarketHub</span>
    </Link>
  );
}
