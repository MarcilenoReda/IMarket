import { Heart } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites';

export function FavoriteButton({
  productId,
  className,
  variant = 'overlay',
}: {
  productId: string;
  className?: string;
  variant?: 'overlay' | 'inline';
}) {
  const ids = useFavoriteIds();
  const toggle = useToggleFavorite();
  const active = ids.has(productId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? 'Remove from favorites' : 'Save to favorites'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(productId, active);
      }}
      className={cn(
        'inline-flex items-center justify-center rounded-full transition-[transform,background-color,color] active:scale-90',
        variant === 'overlay'
          ? 'bg-surface/90 text-text hover:bg-surface size-9 shadow-sm backdrop-blur'
          : 'border-border-strong bg-surface hover:bg-surface-2 h-12 w-12 border',
        active && 'text-danger',
        className,
      )}
    >
      <Heart className={cn('size-[18px]', active && 'fill-current')} aria-hidden="true" />
    </button>
  );
}
