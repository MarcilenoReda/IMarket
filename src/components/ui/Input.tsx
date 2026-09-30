import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export const fieldClass =
  'w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-text placeholder:text-faint shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-2 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leftIcon, rightSlot, ...props },
  ref,
) {
  if (!leftIcon && !rightSlot)
    return <input ref={ref} className={cn(fieldClass, 'h-10', className)} {...props} />;
  return (
    <div className="relative">
      {leftIcon && (
        <span className="text-faint pointer-events-none absolute inset-y-0 left-3 flex items-center">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        className={cn(fieldClass, 'h-10', leftIcon && 'pl-9', rightSlot && 'pr-10', className)}
        {...props}
      />
      {rightSlot && (
        <span className="absolute inset-y-0 right-1 flex items-center">{rightSlot}</span>
      )}
    </div>
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(fieldClass, 'py-2 leading-relaxed', className)}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(fieldClass, 'h-10 appearance-none pr-9', className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="text-faint pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
      </div>
    );
  },
);

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

/** Label + control + hint/error with correct aria wiring (pass `aria-describedby={`${id}-msg`}` to the control). */
export function Field({ label, htmlFor, error, hint, required, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="text-text block text-sm font-medium">
        {label}
        {required && (
          <span className="text-danger ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-msg`} className="text-danger text-xs font-medium" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-msg`} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('text-text flex cursor-pointer items-center gap-2.5 text-sm', className)}>
      <input
        type="checkbox"
        className="border-border-strong size-4 rounded accent-[var(--primary)]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
