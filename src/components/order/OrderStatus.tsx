import {
  Ban,
  CheckCircle2,
  Circle,
  Clock,
  PackageCheck,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { ORDER_STATUS_LABELS, type OrderStatus } from '@shared/constants';
import type { OrderEventDTO } from '@shared/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { Badge, type BadgeTone } from '@/components/ui';

const TONES: Record<OrderStatus, BadgeTone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'primary',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};
const ICONS: Record<OrderStatus, LucideIcon> = {
  PENDING: Clock,
  CONFIRMED: CheckCircle2,
  PROCESSING: Wrench,
  SHIPPED: Truck,
  DELIVERED: PackageCheck,
  CANCELLED: Ban,
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const Icon = ICONS[status];
  return (
    <Badge tone={TONES[status]} icon={<Icon className="size-3" aria-hidden="true" />}>
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}

const FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

/** Vertical timeline: completed steps show their timestamp, future steps are dimmed. */
export function OrderTimeline({
  status,
  events,
}: {
  status: OrderStatus;
  events: OrderEventDTO[];
}) {
  const cancelled = status === 'CANCELLED';
  const reached = new Map(events.map((e) => [e.status, e]));
  const steps: OrderStatus[] = cancelled
    ? [...FLOW.filter((s) => reached.has(s)), 'CANCELLED']
    : FLOW;
  const currentIndex = steps.indexOf(status);

  return (
    <ol className="relative" aria-label="Order progress">
      {steps.map((step, i) => {
        const event = reached.get(step);
        const done = i <= currentIndex;
        const Icon = ICONS[step];
        const isLast = i === steps.length - 1;
        return (
          <li
            key={step}
            className="relative flex gap-4 pb-6 last:pb-0"
            aria-current={step === status ? 'step' : undefined}
          >
            {!isLast && (
              <span
                className={cn(
                  'absolute top-8 left-[15px] h-[calc(100%-2rem)] w-0.5',
                  i < currentIndex ? 'bg-primary' : 'bg-border',
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2',
                step === 'CANCELLED'
                  ? 'border-danger bg-danger-soft text-danger'
                  : done
                    ? 'border-primary bg-primary text-primary-fg'
                    : 'border-border bg-surface text-faint',
              )}
            >
              {done ? (
                <Icon className="size-4" aria-hidden="true" />
              ) : (
                <Circle className="size-2.5" aria-hidden="true" />
              )}
            </span>
            <div className="pt-1">
              <p className={cn('text-sm font-medium', !done && 'text-faint')}>
                {ORDER_STATUS_LABELS[step]}
                <span className="sr-only">{done ? ' — completed' : ' — upcoming'}</span>
              </p>
              {event && (
                <time className="text-muted text-xs" dateTime={event.createdAt}>
                  {formatDateTime(event.createdAt)}
                </time>
              )}
              {event?.note && <p className="text-muted mt-1 text-xs">{event.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
