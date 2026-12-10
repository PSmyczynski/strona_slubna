/** Polska odmiana liczebnika: 1 -> one, 2–4 (poza 12–14) -> few, reszta (w tym 0) -> many. */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n);
  if (a === 1) return one;
  const last = a % 10, tens = a % 100;
  if (last >= 2 && last <= 4 && !(tens >= 12 && tens <= 14)) return few;
  return many;
}
