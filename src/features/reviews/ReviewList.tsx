import type { ReviewDTO } from '@shared/types';
import { formatDate } from '@/lib/format';
import { Avatar, Stars } from '@/components/ui';

export function ReviewItem({ review, showProduct }: { review: ReviewDTO; showProduct?: boolean }) {
  return (
    <li className="py-5 first:pt-0">
      <div className="flex items-start gap-3">
        <Avatar name={review.user.name} src={review.user.avatarUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium">{review.user.name}</p>
            <time className="text-faint text-xs" dateTime={review.createdAt}>
              {formatDate(review.createdAt)}
            </time>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Stars value={review.rating} />
            <span className="sr-only">{review.rating} out of 5 stars</span>
            <span className="text-success text-xs font-medium">Verified purchase</span>
          </div>
          {showProduct && review.product && (
            <p className="text-muted mt-1 text-xs">on {review.product.title}</p>
          )}
          {review.comment && (
            <p className="text-text mt-2 text-sm leading-relaxed">{review.comment}</p>
          )}
        </div>
      </div>
    </li>
  );
}

export function RatingDistribution({
  average,
  count,
  distribution,
}: {
  average: number;
  count: number;
  distribution: { rating: number; count: number }[];
}) {
  return (
    <div className="flex gap-6">
      <div className="text-center">
        <p className="font-display tabular text-4xl font-semibold">
          {count ? average.toFixed(1) : '–'}
        </p>
        <Stars value={average} className="mt-1" />
        <p className="text-muted mt-1 text-xs">
          {count} {count === 1 ? 'review' : 'reviews'}
        </p>
      </div>
      <ul className="flex-1 space-y-1.5" aria-label="Rating distribution">
        {distribution.map((d) => (
          <li key={d.rating} className="flex items-center gap-2 text-xs">
            <span className="text-muted tabular w-3">{d.rating}</span>
            <div
              className="bg-surface-3 h-2 flex-1 overflow-hidden rounded-full"
              role="presentation"
            >
              <div
                className="bg-accent h-full rounded-full"
                style={{ width: `${count ? (d.count / count) * 100 : 0}%` }}
              />
            </div>
            <span className="text-muted tabular w-6 text-right">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
