import { useState } from 'react';
import { X } from 'lucide-react';
import { LIMITS } from '@shared/constants';
import { Input } from '@/components/ui';

export function TagInput({
  value,
  onChange,
  id,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  id: string;
}) {
  const [draft, setDraft] = useState('');
  const commit = () => {
    const tag = draft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .slice(0, 24);
    if (tag && !value.includes(tag) && value.length < LIMITS.maxTagsPerProduct)
      onChange([...value, tag]);
    setDraft('');
  };
  return (
    <div>
      <Input
        id={id}
        value={draft}
        placeholder={
          value.length >= LIMITS.maxTagsPerProduct
            ? 'Tag limit reached'
            : 'Type a tag and press Enter'
        }
        disabled={value.length >= LIMITS.maxTagsPerProduct}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            commit();
          }
          if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
      />
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Tags">
          {value.map((t) => (
            <li
              key={t}
              className="bg-surface-2 inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-2.5 text-xs font-medium"
            >
              #{t}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== t))}
                className="text-muted hover:bg-surface-3 hover:text-text rounded-full p-0.5"
                aria-label={`Remove tag ${t}`}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
