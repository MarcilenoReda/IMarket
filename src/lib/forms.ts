import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from './api';

/**
 * Maps a 422 VALIDATION_ERROR response onto React Hook Form fields so server
 * validation (the source of truth) shows up inline. Returns a message for
 * errors that don't belong to a specific field.
 */
export function applyServerErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (err instanceof ApiError && err.details) {
    let unmatched = false;
    for (const [key, messages] of Object.entries(err.details)) {
      const field = key.split('.')[0]!;
      if (fields.includes(field))
        setError(field as Path<T>, { type: 'server', message: messages[0] });
      else unmatched = true;
    }
    return unmatched ? err.message : null;
  }
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}
