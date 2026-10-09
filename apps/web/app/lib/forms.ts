import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isApiError } from './api/errors';

/**
 * Copies field-level validation errors returned by the API onto a React Hook Form form,
 * so server-side rules (e.g. "email already registered") appear next to the right input.
 * Returns true when at least one field error was applied.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, Path<T>> = {},
): boolean {
  if (!isApiError(error) || !error.details.length) return false;
  let applied = false;
  for (const detail of error.details) {
    const field = (fieldMap[detail.path] ?? detail.path) as Path<T>;
    if (!field || field === '(root)') continue;
    setError(field, { type: 'server', message: detail.message }, { shouldFocus: !applied });
    applied = true;
  }
  return applied;
}
