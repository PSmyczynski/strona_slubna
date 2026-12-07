/**
 * Które sekcje strony widzi gość — czysta logika (bez DOM). Kolejność jak w specu 7.3.
 *
 * - sekcja bez treści w wedding.json (null / pusta lista) jest ukryta;
 * - `rsvp` zawsze (na stronie ogólnej zamiast formularza jest komunikat o kodzie QR);
 * - `bus` / `lodging`: na stronie ogólnej, gdy jest `info`; na osobistej tylko, gdy zaproszenie ma daną opcję i jest `info`;
 * - `gallery`: tylko z linku osobistego (od `gallery.visibleFrom`, jeśli ustawione) i wydarzeniowego;
 * - wejście wydarzeniowe (QR na stołach): tylko powitanie i galeria, bez względu na `visibleFrom`.
 */
import { warsawDay } from "../lib/warsaw";
import type { Invitation } from "../api/types";
import type { WeddingConfig } from "../config/types";
import type { EntryMode } from "../entry/mode";

export type SectionId =
  | "welcome"
  | "ceremony"
  | "reception"
  | "schedule"
  | "bus"
  | "lodging"
  | "rsvp"
  | "gifts"
  | "gallery"
  | "contact";

export const SECTION_ORDER: readonly SectionId[] = [
  "welcome", "ceremony", "reception", "schedule", "bus", "lodging", "rsvp", "gifts", "gallery", "contact",
];

export interface SectionContext {
  mode: EntryMode["kind"];
  invitation: Invitation | null;
  today: Date;
}

export function visibleSections(cfg: WeddingConfig, ctx: SectionContext): SectionId[] {
  if (ctx.mode === "event") return ["welcome", "gallery"];
  const personal = ctx.mode === "personal";
  const inv = ctx.invitation;
  const optional = (info: string | null, invited: boolean | undefined) =>
    info !== null && (personal ? invited === true : true);
  const show: Record<SectionId, boolean> = {
    welcome: true,
    ceremony: cfg.ceremony !== null,
    reception: true,
    schedule: cfg.schedule.length > 0,
    bus: optional(cfg.bus.info, inv?.bus),
    lodging: optional(cfg.lodging.info, inv?.lodging),
    rsvp: true,
    gifts: cfg.gifts.text !== null,
    gallery: personal && (cfg.gallery.visibleFrom === null || warsawDay(ctx.today) >= cfg.gallery.visibleFrom),
    contact: cfg.contact.length > 0,
  };
  return SECTION_ORDER.filter((id) => show[id]);
}
