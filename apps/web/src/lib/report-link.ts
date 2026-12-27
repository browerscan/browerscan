/** The report identifier is a bearer capability. Never infer it from a network address. */
export function isReportId(value: unknown): value is string {
  return typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
