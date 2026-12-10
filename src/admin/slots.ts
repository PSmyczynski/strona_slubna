/**
 * Indeks slotu dla nowej osoby albo -1. Z `attendance` (aktualna odpowiedź) preferuje pierwszy pusty slot BEZ wpisu
 * w odpowiedzi, żeby nowa osoba nie odziedziczyła odpowiedzi poprzedniej; dopiero gdy takiego nie ma — pierwszy pusty.
 */
export function addPersonSlot(slots: string[], attendance?: Record<string, boolean> | null): number {
  const empty = slots.map((s, i) => (s.trim() ? -1 : i)).filter((i) => i >= 0);
  if (!attendance) return empty[0] ?? -1;
  return empty.find((i) => !(`p${i + 1}` in attendance)) ?? empty[0] ?? -1;
}

/** Czy slot ma w odpowiedzi wpis (czyli odpowiedź należała do poprzedniej osoby). */
export const slotHasAnswer = (i: number, attendance?: Record<string, boolean> | null): boolean =>
  !!attendance && `p${i + 1}` in attendance;

/** Czyści slot i nie przesuwa pozostałych osób (odpowiedzi są przypisane do p1…p8). */
export function removePersonSlot(slots: string[], i: number): string[] {
  return slots.map((s, idx) => (idx === i ? "" : s));
}
