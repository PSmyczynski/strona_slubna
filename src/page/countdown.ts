/** Odliczanie do ślubu: czysta arytmetyka + godzina rozpoczęcia w czasie polskim + licznik w DOM. */
import type { WeddingConfig } from "../config/types";

export interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Ile zostało do `target` (pełne jednostki, w dół); `null`, gdy ta chwila już minęła. */
export function countdown(target: Date, now: Date): Remaining | null {
  const ms = target.getTime() - now.getTime();
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

const ZONE = "Europe/Warsaw";

/** Przesunięcie strefy (minuty) w danej chwili; bez Intl ze strefami — czas lokalny przeglądarki. */
function zoneOffset(utcMs: number): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: ZONE, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(utcMs));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
    if (Number.isFinite(asUtc)) return Math.round((asUtc - utcMs) / 60000);
  } catch {
    // starsza przeglądarka bez stref w Intl — niżej czas lokalny
  }
  return -new Date(utcMs).getTimezoneOffset();
}

/** „15:00”, „15.30”, „ok. 15:30” → [15, 30]; nic czytelnego → null. */
export function parseTime(t: string | null): [number, number] | null {
  const m = /(\d{1,2})[:.](\d{2})/.exec(t ?? "");
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? [h, min] : null;
}

/** Chwila odpowiadająca godzinie h:min dnia `iso` („2028-08-18”) w czasie polskim; dzień może wyjść poza miesiąc. */
export function warsawTime(iso: string, h: number, min: number, dayOffset = 0): Date {
  const [y, m, d] = iso.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d + dayOffset, h, min);
  // dwa przybliżenia: przesunięcie liczone dla chwili już przesuniętej (poprawne także przy zmianie czasu)
  const first = wall - zoneOffset(wall) * 60000;
  return new Date(wall - zoneOffset(first) * 60000);
}

/** Początek ślubu w czasie polskim: godzina ceremonii, potem przyjęcia, a bez godzin — północ dnia ślubu. */
export function weddingStart(cfg: Pick<WeddingConfig, "date" | "ceremony" | "reception">): Date {
  const [h, min] = parseTime(cfg.ceremony?.time ?? null) ?? parseTime(cfg.reception.time) ?? [0, 0];
  return warsawTime(cfg.date, h, min);
}

const pad = (n: number) => String(n).padStart(2, "0");

export interface CountdownCells {
  days: HTMLElement;
  daysLabel: HTMLElement;
  hours: HTMLElement;
  minutes: HTMLElement;
  seconds: HTMLElement;
}

/** Zapas po pełnej sekundzie: timer nigdy nie strzela wcześniej, ale bywa spóźniony o kilka ms. */
const TICK_SLACK_MS = 25;

/**
 * Licznik co sekundę. Każde odświeżenie ustawia następne tuż po pełnej sekundzie pozostałego czasu (liczone od nowa,
 * nie setInterval) — sekundy nie przeskakują ani się nie powtarzają, a opóźniony timer nie przesuwa kolejnych.
 * `onEnd` — gdy chwila minie (wtedy licznik staje). Zwraca funkcję zatrzymującą.
 */
export function runCountdown(
  cells: CountdownCells,
  target: Date,
  now: () => Date,
  dayWord: (n: number) => string,
  onEnd: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const tick = () => {
    timer = null;
    const t = now();
    const r = countdown(target, t);
    if (!r) {
      onEnd();
      return;
    }
    cells.days.textContent = String(r.days);
    cells.daysLabel.textContent = dayWord(r.days);
    cells.hours.textContent = pad(r.hours);
    cells.minutes.textContent = pad(r.minutes);
    cells.seconds.textContent = pad(r.seconds);
    timer = setTimeout(tick, ((target.getTime() - t.getTime()) % 1000) + TICK_SLACK_MS);
  };
  tick();
  return stop;
}
