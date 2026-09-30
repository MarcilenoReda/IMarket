import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TimePoint } from '@shared/types';
import { formatCompact } from '@/lib/format';

const shortDate = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });

function TooltipBox({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  format: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="border-border bg-surface rounded-lg border px-3 py-2 text-xs shadow-md">
      <p className="text-muted">
        {label && /^\d{4}-\d{2}-\d{2}$/.test(label) ? shortDate(label) : label}
      </p>
      <p className="tabular mt-0.5 font-semibold">{format(payload[0]!.value)}</p>
    </div>
  );
}

export function TrendChart({
  data,
  format = (v) => v.toLocaleString(),
  height = 240,
  label,
}: {
  data: TimePoint[];
  format?: (v: number) => string;
  height?: number;
  label: string;
}) {
  const total = data.reduce((s, p) => s + p.value, 0);
  return (
    <figure
      aria-label={`${label}: ${format(total)} total over ${data.length} days`}
      style={{ height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id={`fill-${label.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompact(v)}
            tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
            axisLine={false}
            tickLine={false}
            width={48}
            allowDecimals={false}
          />
          <Tooltip
            content={<TooltipBox format={format} />}
            cursor={{ stroke: 'var(--border-strong)' }}
          />
          <Area
            type="linear"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            fill={`url(#fill-${label.replace(/\W/g, '')})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function HBarChart({
  data,
  format = (v) => v.toLocaleString(),
  label,
}: {
  data: { name: string; value: number }[];
  format?: (v: number) => string;
  label: string;
}) {
  const height = Math.max(160, data.length * 38);
  return (
    <figure aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            tickFormatter={(v: number) => formatCompact(v)}
            tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + '…' : v)}
          />
          <Tooltip content={<TooltipBox format={format} />} cursor={{ fill: 'var(--surface-2)' }} />
          <Bar dataKey="value" fill="var(--primary)" radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
