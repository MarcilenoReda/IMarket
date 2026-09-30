import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

export function Stars({
  value,
  size = 'sm',
  className,
}: {
  value: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const px = size === 'sm' ? 'size-3.5' : size === 'md' ? 'size-4' : 'size-5';
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <span key={i} className="relative inline-block">
            <Star className={cn(px, 'text-border-strong')} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn(px, 'text-accent')} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "★ 4.8 (128 reviews)" — always computed from DB review rows. */
export function RatingSummary({
  average,
  count,
  className,
  compact,
}: {
  average: number;
  count: number;
  className?: string;
  compact?: boolean;
}) {
  if (count === 0)
    return <span className={cn('text-faint text-xs', className)}>No reviews yet</span>;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm', className)}>
      <Star
        className="text-accent size-3.5"
        fill="currentColor"
        strokeWidth={0}
        aria-hidden="true"
      />
      <span className="tabular font-semibold">{average.toFixed(1)}</span>
      <span className="text-muted">
        ({count.toLocaleString()}
        {compact ? '' : count === 1 ? ' review' : ' reviews'})
      </span>
      <span className="sr-only">Rated {average.toFixed(1)} out of 5</span>
    </span>
  );
}

export function StarInput({
  value,
  onChange,
  id,
}: {
  value: number;
  onChange: (v: number) => void;
  id?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Rating" id={id} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          onClick={() => onChange(i)}
          className="rounded p-0.5 transition-transform hover:scale-110"
        >
          <Star
            className={cn('size-7', i <= value ? 'text-accent' : 'text-border-strong')}
            fill="currentColor"
            strokeWidth={0}
          />
        </button>
      ))}
    </div>
  );
}
