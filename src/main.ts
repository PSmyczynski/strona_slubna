import "./styles/base.css";
import { config } from "./config";
import type { WeddingConfig } from "./config/types";
import { createApi } from "./api/client";
import { motionSettings } from "./envelope/motion";
import { startApp } from "./app";

// Wejścia: `/` (ogólne), `/?z=<KOD>` (zaproszenie osobiste), `/?g=<KOD>` (QR na stołach) — patrz src/app.ts.
// Bez apiUrl w wedding.json atrapa API działa tylko w trybie deweloperskim (?z=K7M2PQX, ?z=ABCD234); w produkcji strona zachowuje się jak „API nie odpowiada”.
// Tylko w trybie deweloperskim: ?motion=full|reduce, ?freeze=<ms>, ?greeting=<tekst powitania>,
// ?sample=1 — przykładowe treści wszystkich sekcji (src/dev/wedding.sample.json; nie trafia do wersji produkcyjnej),
// ?dzien=RRRR-MM-DD — podgląd etapu strony: „teraz” to południe tego dnia w Warszawie (zegar idzie dalej).

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const root = document.querySelector<HTMLDivElement>("#app")!;
const search = location.search;
const systemReduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const motion = motionSettings(search, systemReduce, import.meta.env.DEV);

// warunki wprost na import.meta.env.DEV (nie przez zmienną) — Vite podstawia stałą i wycina gałąź z wersji produkcyjnej
async function devConfig(): Promise<WeddingConfig> {
  if (new URLSearchParams(search).get("sample") !== "1") return config;
  const [{ default: sample }, { loadConfig }] = await Promise.all([import("./dev/wedding.sample.json"), import("./config/load")]);
  return loadConfig(sample);
}

function devNow(): (() => Date) | undefined {
  const day = new URLSearchParams(search).get("dzien");
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  // 12:00 czasu letniego (zimą 11:00) — w obu przypadkach ten sam dzień w Warszawie
  const shift = Date.parse(`${day}T12:00:00+02:00`) - Date.now();
  return Number.isNaN(shift) ? undefined : () => new Date(Date.now() + shift);
}

async function main(): Promise<void> {
  const cfg = import.meta.env.DEV ? await devConfig() : config;
  await startApp({
    root,
    search,
    config: cfg,
    api: createApi(cfg.apiUrl),
    motion,
    now: import.meta.env.DEV ? devNow() : undefined,
    greetingOverride: import.meta.env.DEV ? new URLSearchParams(search).get("greeting") : null,
  });
}

main().catch((err) => console.error("Strona: start się nie powiódł", err));
