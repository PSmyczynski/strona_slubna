/**
 * Znaczniki <head> z wedding.json, wstawiane przy budowaniu (plugin w vite.config.ts): tytuł, opis, podgląd linku
 * (Open Graph — Messenger, WhatsApp, SMS, Facebook) i ikony. Podglądy nie uruchamiają skryptów strony, dlatego to
 * musi być w HTML; jeden podgląd dla wszystkich linków (także osobistych `?z=`).
 * Obraz podglądu (public/og.jpg) i ikony robi `npm run make:share` (tools/make-share-images.mjs).
 * Importy z rozszerzeniem .ts: moduł ładuje też vite.config.ts, a natywny loader konfiguracji Vite go nie dopisuje.
 */
import { envelopeDate, firstName } from "../envelope/text.ts";
import { longDate } from "../page/format.ts";
import type { WeddingConfig } from "./types";

export const SHARE_IMAGE = { file: "og.jpg", width: 1200, height: 630 } as const;
export const ICONS = { favicon: "favicon-48.png", appleTouch: "apple-touch-icon.png" } as const;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#39;");

/** „Natalia & Piotr — 18.08.2028” */
export function pageTitle(cfg: WeddingConfig): string {
  return `${firstName(cfg.couple.bride)} & ${firstName(cfg.couple.groom)} — ${envelopeDate(cfg.date).replace(/ · /g, ".")}`;
}

/** „Zapraszamy na nasz ślub — 18 sierpnia 2028, Sarah, Kuklice.” */
export function pageDescription(cfg: WeddingConfig): string {
  return `Zapraszamy na nasz ślub — ${longDate(cfg.date)}, ${cfg.reception.name}, ${cfg.reception.address}.`;
}

/** `base` = ścieżka bazowa Vite („/” albo „/repo/”). Z siteUrl adresy są pełne (wymaga tego m.in. Facebook). */
export function headTags(cfg: WeddingConfig, base: string): string {
  const title = esc(pageTitle(cfg));
  const desc = esc(pageDescription(cfg));
  const image = cfg.siteUrl ? `${cfg.siteUrl}/${SHARE_IMAGE.file}` : `${base}${SHARE_IMAGE.file}`;
  const meta = (k: "name" | "property", key: string, v: string) => `<meta ${k}="${key}" content="${esc(v)}" />`;
  return [
    `<meta name="description" content="${desc}" />`,
    meta("property", "og:type", "website"),
    meta("property", "og:locale", "pl_PL"),
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    cfg.siteUrl && meta("property", "og:url", `${cfg.siteUrl}/`),
    meta("property", "og:image", image),
    meta("property", "og:image:type", "image/jpeg"),
    meta("property", "og:image:width", String(SHARE_IMAGE.width)),
    meta("property", "og:image:height", String(SHARE_IMAGE.height)),
    meta("property", "og:image:alt", "Bordowa koperta z pieczęcią z kości słoniowej — zaproszenie na ślub"),
    meta("name", "twitter:card", "summary_large_image"),
    // ikony z katalogu public/ — Vite dopisuje ścieżkę bazową przy budowaniu
    `<link rel="icon" type="image/png" sizes="48x48" href="/${ICONS.favicon}" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/${ICONS.appleTouch}" />`,
  ]
    .filter(Boolean)
    .join("\n    ");
}

/** Komunikat, gdy wedding.json ma znacznik przykładowych danych (nie mogą trafić do publikacji), albo null. */
export function sampleDataProblem(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || (raw as Record<string, unknown>).przykladoweDane !== true) return null;
  return (
    "src/config/wedding.json zawiera przykładowe dane (pole „przykladoweDane”: true). " +
    "Wpiszcie prawdziwe dane i usuńcie to pole przed publikacją strony."
  );
}
