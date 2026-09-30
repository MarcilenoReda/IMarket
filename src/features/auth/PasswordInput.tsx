import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui';

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        {...props}
        rightSlot={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="text-faint hover:text-text rounded-md p-2"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        }
      />
    );
  },
);

/** Live checklist mirroring the server-side password policy. */
export function PasswordRules({ value }: { value: string }) {
  const rules = [
    { ok: value.length >= 8, label: '8+ characters' },
    { ok: /[a-z]/.test(value), label: 'Lowercase letter' },
    { ok: /[A-Z]/.test(value), label: 'Uppercase letter' },
    { ok: /[0-9]/.test(value), label: 'Number' },
  ];
  return (
    <ul className="mt-2 grid grid-cols-2 gap-1 text-xs" aria-label="Password requirements">
      {rules.map((r) => (
        <li key={r.label} className={r.ok ? 'text-success' : 'text-faint'}>
          <span aria-hidden="true">{r.ok ? '✓' : '○'}</span> {r.label}
          <span className="sr-only">{r.ok ? ' (met)' : ' (not met)'}</span>
        </li>
      ))}
    </ul>
  );
}
