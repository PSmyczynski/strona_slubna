/** Teksty na kopercie: powitanie (linia odręczna + wersaliki), data, imiona nadawców. */
import { copy } from "../copy.ts";

export interface Greeting {
  /** linia odręczna (Great Vibes), np. „Kochani”; pusta, gdy powitanie nie zaczyna się znanym słowem */
  script: string;
  /** linia wersalikami (wielkie litery nadaje CSS — w DOM zostaje zwykły zapis, czytelny dla czytników ekranu) */
  caps: string;
}

/** Wejście ogólne (bez kodu zaproszenia) — tekst w src/copy.ts. */
export const PUBLIC_GREETING: Greeting = copy.envelope.publicGreeting;

const GREETING_WORDS = [
  "kochani", "kochana", "kochany",
  "drodzy", "droga", "drogi",
  "szanowni", "szanowna", "szanowny",
];

/**
 * „Kochani Anna i Tomek” → { script: "Kochani", caps: "Anna i Tomek" }.
 * Pierwsze słowo z listy powitań (bez względu na wielkość liter) trafia do linii odręcznej,
 * reszta do wersalików; bez znanego pierwszego słowa całość idzie do wersalików.
 */
export function splitGreeting(s: string): Greeting {
  const clean = s.replace(/\s+/g, " ").trim().replace(/[\s,;.!]+$/, "");
  if (!clean) return { script: "", caps: "" };
  const m = /^([^\s,]+),?\s*(.*)$/.exec(clean);
  const first = m?.[1] ?? "";
  if (!GREETING_WORDS.includes(first.toLocaleLowerCase("pl"))) return { script: "", caps: clean };
  const script = first.charAt(0).toLocaleUpperCase("pl") + first.slice(1).toLocaleLowerCase("pl");
  return { script, caps: (m?.[2] ?? "").trim() };
}

/** "2028-08-18" → "18 · 08 · 2028" */
export function envelopeDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d} · ${m} · ${y}`;
}

/** "Natalia Paluch" → "Natalia" */
export function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? "";
}

/** Polska typografia: jednoliterowe słowa (a, i, o, u, w, z) łączy twardą spacją z następnym — nie zostają na końcu wiersza. */
export function bindOrphans(s: string): string {
  const once = (t: string) => t.replace(/(^|[\s\u00A0])([aiouwz])[ \t]+(?=\S)/giu, "$1$2\u00A0");
  return once(once(s));   // dwa przebiegi: sąsiednie jednoliterowe słowa („a i Jan”)
}
