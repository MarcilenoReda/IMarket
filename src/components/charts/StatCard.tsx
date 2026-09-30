import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui';

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-muted text-sm">{label}</p>
        <Icon className="text-faint size-4" aria-hidden="true" />
      </div>
      <p className="font-display tabular mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="text-muted mt-1 text-xs">{hint}</p>}
    </Card>
  );
}

export function RangeSelect({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div
      className="border-border bg-surface inline-flex rounded-lg border p-0.5"
      role="group"
      aria-label="Date range"
    >
      {[7, 30, 90].map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={value === d}
          onClick={() => onChange(d)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${value === d ? 'bg-surface-3 text-text' : 'text-muted hover:text-text'}`}
        >
          {d}d
        </button>
      ))}
    </div>
  );
}
