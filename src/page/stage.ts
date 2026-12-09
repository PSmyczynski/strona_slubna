/** Etap strony wg dnia w Europe/Warsaw: przed ślubem, dzień wesela, poprawiny (dzień po), po weselu. */
import { warsawDay } from "../lib/warsaw";

export type Stage = "przed" | "wesele" | "poprawiny" | "po";

/** "2028-08-31", 1 → "2028-09-01" (kalendarz w UTC — bez stref i zmian czasu). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function stageFor(weddingDate: string, now: Date): Stage {
  const today = warsawDay(now);
  if (today < weddingDate) return "przed";
  if (today === weddingDate) return "wesele";
  if (today === addDays(weddingDate, 1)) return "poprawiny";
  return "po";
}
