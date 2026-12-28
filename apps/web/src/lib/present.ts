const PLACEHOLDERS = new Set(['unknown', 'unsupported', 'error', 'unavailable', 'not measured', 'xx']);

/** Collectors write a placeholder or 0 when a signal could not be read. Null means "Not measured". */
export function present(value: string | number | null | undefined): string | null {
  if (typeof value === 'number') return value > 0 ? String(value) : null;
  const text = value?.trim();
  return text && !PLACEHOLDERS.has(text.toLowerCase()) ? text : null;
}

/** "UNKNOWN Unknown" style joins carry no reading either. */
export function presentJoined(value: string | null | undefined): string | null {
  return value?.split(/[\s,]+/).some(part => present(part)) ? value.trim() : null;
}
