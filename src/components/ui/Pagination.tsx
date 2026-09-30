import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageMeta } from '@shared/types';
import { cn } from '@/lib/cn';

function pagesToShow(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

export function Pagination({
  meta,
  onPageChange,
  className,
}: {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (meta.totalPages <= 1) return null;
  const { page, totalPages } = meta;
  const btn =
    'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors';
  return (
    <nav
      aria-label="Pagination"
      className={cn('flex items-center justify-between gap-2', className)}
    >
      <p className="text-muted hidden text-sm sm:block">
        Page <span className="text-text font-medium">{page}</span> of {totalPages} ·{' '}
        {meta.total.toLocaleString()} results
      </p>
      <div className="flex w-full items-center justify-between gap-1 sm:w-auto">
        <button
          type="button"
          className={cn(
            btn,
            'border-border bg-surface hover:bg-surface-2 border disabled:opacity-40',
          )}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-muted text-sm sm:hidden">
          {page} / {totalPages}
        </span>
        <div className="hidden items-center gap-1 sm:flex">
          {pagesToShow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="text-faint px-1">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  btn,
                  p === page ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2',
                )}
              >
                {p}
              </button>
            ),
          )}
        </div>
        <button
          type="button"
          className={cn(
            btn,
            'border-border bg-surface hover:bg-surface-2 border disabled:opacity-40',
          )}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
