/**
 * Które sekcje strony widzi gość — czysta logika (bez DOM). Kolejność jak w specu 7.3, etapy wg specu etapów (Cele 2–5).
 *
 * - `przed`: jak przed etapami — sekcja bez treści w wedding.json (null / pusta lista) ukryta; `rsvp` zawsze (na stronie
 *   ogólnej zamiast formularza jest komunikat o kodzie QR); `bus` / `lodging`: na stronie ogólnej, gdy jest `info`, na
 *   osobistej tylko z daną opcją w zaproszeniu; `afterParty` tylko osobiste z flagą; `timeline` na ogólnej i osobistej;
 *   wejście wydarzeniowe (QR na stołach): tylko powitanie i galeria;
 * - `wesele` / `poprawiny` / `po`: listy z tabeli w specu, nadal bez sekcji pustych w configu;
 * - `gallery`: od dnia wesela z linku osobistego (od `gallery.visibleFrom`, jeśli ustawione) i wydarzeniowego; przed ślubem
 *   tylko z QR na stołach (do sprawdzenia kodów).
 */
import { warsawDay } from "../lib/warsaw";
import type { Invitation } from "../api/types";
import type { WeddingConfig } from "../config/types";
import type { EntryMode } from "../entry/mode";
import type { Stage } from "./stage";

export type SectionId =
  | "welcome"
  | "seat"
  | "ceremony"
  | "reception"
  | "schedule"
  | "afterParty"
  | "songs"
  | "bus"
  | "lodging"
  | "rsvp"
  | "gifts"
  | "timeline"
  | "thanks"
  | "gallery"
  | "contact";

export interface SectionContext {
  mode: EntryMode["kind"];
  invitation: Invitation | null;
  today: Date;
  stage: Stage;
}

type Mode = SectionContext["mode"];

/** Sekcje etapu w kolejności na stronie (przed odfiltrowaniem pustych). */
function stageSections(stage: Stage, mode: Mode, afterPartyGuest: boolean): SectionId[] {
  switch (stage) {
    case "przed":
      return mode === "event"
        ? ["welcome", "gallery"]
        // bez galerii przed ślubem; poprawiny po informacjach o weselu, RSVP na końcu (kontakt jako stopka) — decyzja Piotra
        : ["welcome", "ceremony", "reception", "schedule", "bus", "lodging", "afterParty", "gifts", "timeline", "rsvp", "contact"];
    case "wesele":
      if (mode === "event") return ["welcome", "seat", "schedule", "songs", "gallery"];
      if (mode === "personal") return ["welcome", "seat", "ceremony", "reception", "schedule", "songs", "gallery", "contact"];
      return ["welcome", "ceremony", "reception", "schedule", "contact"];
    case "poprawiny":
      if (mode === "event") return ["welcome", "afterParty", "gallery"];
      return afterPartyGuest ? ["welcome", "afterParty", "gallery", "contact"] : stageSections("po", mode, false);
    case "po":
      return mode === "public" ? ["welcome", "thanks"] : ["welcome", "thanks", "gallery"];
  }
}

export function visibleSections(cfg: WeddingConfig, ctx: SectionContext): SectionId[] {
  const personal = ctx.mode === "personal";
  const inv = ctx.invitation;
  const afterPartyGuest = personal && inv?.afterParty === true && cfg.afterParty != null;
  const optional = (info: string | null, invited: boolean | undefined) =>
    info !== null && (personal ? invited === true : true);
  const has: Record<SectionId, boolean> = {
    welcome: true,
    seat: true,
    ceremony: cfg.ceremony !== null,
    reception: true,
    schedule: cfg.schedule.length > 0,
    afterParty: cfg.afterParty != null && (afterPartyGuest || ctx.mode === "event"),
    songs: true,
    bus: optional(cfg.bus.info, inv?.bus),
    lodging: optional(cfg.lodging.info, inv?.lodging),
    rsvp: true,
    gifts: cfg.gifts.text !== null,
    timeline: true,
    thanks: true,
    gallery:
      ctx.mode === "event" ||
      (personal && (cfg.gallery.visibleFrom === null || warsawDay(ctx.today) >= cfg.gallery.visibleFrom)),
    contact: cfg.contact.length > 0,
  };
  return stageSections(ctx.stage, ctx.mode, afterPartyGuest).filter((id) => has[id]);
}
