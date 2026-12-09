import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { CONDITION_LABELS, PRODUCT_CONDITIONS, type ProductCondition } from '@shared/constants';
import type { CategoryDTO } from '@shared/types';
import { cn } from '@/lib/cn';
import { Button, Checkbox, Input, Skeleton } from '@/components/ui';

export interface FilterValues {
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  condition: ProductCondition[];
  minRating?: string;
  inStock: boolean;
}

interface Props {
  values: FilterValues;
  categories: CategoryDTO[] | undefined;
  onChange: (patch: Partial<FilterValues>) => void;
  onReset: () => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-border border-b py-5 first:pt-0 last:border-0">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

export function FilterPanel({ values, categories, onChange, onReset }: Props) {
  const [min, setMin] = useState(values.minPrice ?? '');
  const [max, setMax] = useState(values.maxPrice ?? '');
  const [priceError, setPriceError] = useState<string | null>(null);

  const externalPrice = `${values.minPrice ?? ''}|${values.maxPrice ?? ''}`;
  const [syncedPrice, setSyncedPrice] = useState(externalPrice);
  if (externalPrice !== syncedPrice) {
    setSyncedPrice(externalPrice);
    setMin(values.minPrice ?? '');
    setMax(values.maxPrice ?? '');
  }

  const applyPrice = (e: FormEvent) => {
    e.preventDefault();
    if (min && max && Number(min) > Number(max)) {
      setPriceError('Min price must be lower than max price.');
      return;
    }
    setPriceError(null);
    onChange({ minPrice: min || undefined, maxPrice: max || undefined });
  };

  return (
    <div>
      <Section title="Category">
        {!categories ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-32" />
            ))}
          </div>
        ) : (
          <ul className="space-y-1">
            {[
              { slug: undefined, name: 'All categories', productCount: undefined, id: 'all' },
              ...categories,
            ].map((c) => {
              const active = values.category === c.slug;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ category: c.slug })}
                    className={cn(
                      'hover:bg-surface-2 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                      active ? 'bg-primary-soft text-primary font-medium' : 'text-muted',
                    )}
                  >
                    <span>{c.name}</span>
                    {c.productCount !== undefined && (
                      <span className="text-faint tabular text-xs">{c.productCount}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Price (ج.م)">
        <form onSubmit={applyPrice} className="space-y-3" noValidate>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="minPrice">
              Minimum price
            </label>
            <Input
              id="minPrice"
              inputMode="numeric"
              type="number"
              min={0}
              placeholder="Min"
              value={min}
              onChange={(e) => setMin(e.target.value)}
            />
            <span className="text-faint" aria-hidden="true">
              –
            </span>
            <label className="sr-only" htmlFor="maxPrice">
              Maximum price
            </label>
            <Input
              id="maxPrice"
              inputMode="numeric"
              type="number"
              min={0}
              placeholder="Max"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
          </div>
          {priceError && (
            <p className="text-danger text-xs" role="alert">
              {priceError}
            </p>
          )}
          <Button type="submit" variant="outline" size="sm" className="w-full">
            Apply price
          </Button>
        </form>
      </Section>

      <Section title="Condition">
        <div className="space-y-2.5">
          {PRODUCT_CONDITIONS.map((c) => (
            <Checkbox
              key={c}
              label={CONDITION_LABELS[c]}
              checked={values.condition.includes(c)}
              onChange={(e) =>
                onChange({
                  condition: e.target.checked
                    ? [...values.condition, c]
                    : values.condition.filter((x) => x !== c),
                })
              }
            />
          ))}
        </div>
      </Section>

      <Section title="Rating">
        <div className="space-y-1" role="radiogroup" aria-label="Minimum rating">
          {[undefined, '4', '3', '2'].map((r) => (
            <label
              key={r ?? 'any'}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1 text-sm"
            >
              <input
                type="radio"
                name="rating"
                className="accent-[var(--primary)]"
                checked={values.minRating === r}
                onChange={() => onChange({ minRating: r })}
              />
              {r ? (
                <span className="inline-flex items-center gap-1">
                  {r}
                  <Star
                    className="text-accent size-3.5"
                    fill="currentColor"
                    strokeWidth={0}
                    aria-hidden="true"
                  />{' '}
                  &amp; up
                </span>
              ) : (
                'Any rating'
              )}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Availability">
        <Checkbox
          label="In stock only"
          checked={values.inStock}
          onChange={(e) => onChange({ inStock: e.target.checked })}
        />
      </Section>

      <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={onReset}>
        Reset all filters
      </Button>
    </div>
  );
}
