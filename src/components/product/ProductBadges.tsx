import { CheckCircle2, CircleSlash, AlertTriangle } from 'lucide-react';
import { CONDITION_LABELS, LIMITS, type ProductCondition } from '@shared/constants';
import { Badge } from '@/components/ui';

export function ConditionBadge({ condition }: { condition: ProductCondition }) {
  return (
    <Badge tone={condition === 'NEW' ? 'primary' : 'neutral'}>{CONDITION_LABELS[condition]}</Badge>
  );
}

/** Stock state uses icon + text, never colour alone. */
export function StockBadge({
  quantity,
  isActive = true,
}: {
  quantity: number;
  isActive?: boolean;
}) {
  if (!isActive)
    return (
      <Badge tone="neutral" icon={<CircleSlash className="size-3" aria-hidden="true" />}>
        Unavailable
      </Badge>
    );
  if (quantity === 0)
    return (
      <Badge tone="danger" icon={<CircleSlash className="size-3" aria-hidden="true" />}>
        Out of stock
      </Badge>
    );
  if (quantity <= LIMITS.lowStockThreshold)
    return (
      <Badge tone="warning" icon={<AlertTriangle className="size-3" aria-hidden="true" />}>
        Only {quantity} left
      </Badge>
    );
  return (
    <Badge tone="success" icon={<CheckCircle2 className="size-3" aria-hidden="true" />}>
      In stock
    </Badge>
  );
}
