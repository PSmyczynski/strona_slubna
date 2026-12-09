/** Drobne formatowanie dla strony: daty po polsku, link do map, numer telefonu. Nazwy miesięcy/dni w src/copy.ts. */
import { copy } from "../copy.ts";

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

/** "2028-08-18" → "18 sierpnia 2028" */
export function longDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${d} ${copy.page.months[m - 1]} ${y}`;
}

/** "2028-08-18" → "piątek, 18 sierpnia 2028" (dzień tygodnia liczony w UTC — niezależnie od strefy przeglądarki) */
export function weekdayDate(iso: string): string {
  const [y, m, d] = parts(iso);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${copy.page.weekdays[wd]}, ${longDate(iso)}`;
}

/** Link do Map Google (bez osadzania). */
export function mapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Link do Map Apple (otwiera aplikację na iPhonie/Macu). */
export function appleMapsUrl(name: string, lat: number, lng: number): string {
  return `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(name)}`;
}

/** "+48 600 000 000" → "tel:+48600000000" */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
