import { describe, expect, it } from "vitest";
import type { Invitation } from "../api/types";
import type { WeddingConfig } from "../config/types";
import { visibleSections } from "./sections";
import type { Stage } from "./stage";

const cfg = (over: Partial<WeddingConfig> = {}): WeddingConfig => ({
  couple: { bride: "Natalia Paluch", groom: "Piotr Smyczyński", initials: "N & P" },
  date: "2028-08-18",
  rsvpDeadline: "2028-06-30",
  ceremony: { name: "Kościół", address: "Kąty Wrocławskie", time: "15:00", lat: 51, lng: 16.7 },
  reception: { name: "Sarah", address: "Kuklice", time: "17:00", lat: 50.9558957, lng: 16.9459974 },
  schedule: [{ time: "15:00", label: "Ślub" }],
  bus: { info: "Autobus spod kościoła na salę", stops: ["Wrocław"] },
  lodging: { info: "Pokoje w Sarah" },
  gifts: { text: "Zamiast kwiatów — wino" },
  gallery: { visibleFrom: null },
  contact: [{ name: "Natalia", phone: "+48 600 000 000" }],
  apiUrl: null,
  siteUrl: null,
  ...over,
});

const inv = (over: Partial<Invitation> = {}): Invitation => ({
  code: "K7M2PQX",
  envelopeName: "Kochani Anna i Marek",
  people: [
    { id: "p1", name: "Anna" },
    { id: "p2", name: "Marek" },
  ],
  plusOne: false,
  bus: true,
  lodging: true,
  response: null,
  ...over,
});

const today = new Date(2027, 0, 10, 12);

describe("visibleSections", () => {
  it("public, pusty nocleg → bez lodging i gallery, z rsvp", () => {
    const s = visibleSections(cfg({ lodging: { info: null } }), { mode: "public", invitation: null, today, stage: "przed" });
    expect(s).not.toContain("lodging");
    expect(s).not.toContain("gallery");
    expect(s).toContain("rsvp");
  });

  it("public, pełny config → kolejność jak w specu 7.3 (bez galerii)", () => {
    const s = visibleSections(cfg(), { mode: "public", invitation: null, today, stage: "przed" });
    expect(s).toEqual(["welcome", "ceremony", "reception", "schedule", "bus", "lodging", "gifts", "timeline", "rsvp", "contact"]);
  });

  it("personal, pełny config i zaproszenie z autobusem i noclegiem → wszystkie sekcje w kolejności 7.3", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: inv(), today, stage: "przed" });
    expect(s).toEqual([
      "welcome", "ceremony", "reception", "schedule", "bus", "lodging", "gifts", "timeline", "rsvp", "contact",
    ]);
  });

  it("sekcje bez treści (null / pusta lista) są ukryte; welcome, reception i rsvp zostają", () => {
    const empty = cfg({
      ceremony: null,
      schedule: [],
      bus: { info: null, stops: ["Wrocław"] },
      lodging: { info: null },
      gifts: { text: null },
      contact: [],
    });
    expect(visibleSections(empty, { mode: "public", invitation: null, today, stage: "przed" })).toEqual(["welcome", "reception", "timeline", "rsvp"]);
  });

  it("personal z invitation.bus = false i ustawionym bus.info → bez bus", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: inv({ bus: false }), today, stage: "przed" });
    expect(s).not.toContain("bus");
    expect(s).toContain("lodging");
  });

  it("personal z invitation.lodging = true, ale bez lodging.info → bez lodging", () => {
    const s = visibleSections(cfg({ lodging: { info: null } }), { mode: "personal", invitation: inv(), today, stage: "przed" });
    expect(s).not.toContain("lodging");
  });

  it("personal bez zaproszenia (null) → bez bus/lodging (zależą od zaproszenia)", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: null, today, stage: "przed" });
    expect(s).not.toContain("bus");
    expect(s).not.toContain("lodging");
  });

  it("personal, gallery.visibleFrom = 2028-08-18: dzień wcześniej bez galerii, w dniu wesela jest", () => {
    const c = cfg({ gallery: { visibleFrom: "2028-08-18" } });
    const before = visibleSections(c, { mode: "personal", invitation: inv(), today: new Date("2028-08-17T21:59:00Z") /* 23:59 w Warszawie */, stage: "przed" });
    const on = visibleSections(c, { mode: "personal", invitation: inv(), today: new Date("2028-08-17T22:01:00Z") /* 00:01 w Warszawie */, stage: "wesele" });
    expect(before).not.toContain("gallery");
    expect(on).toContain("gallery");
  });

  it("event → dokładnie welcome i gallery", () => {
    expect(visibleSections(cfg(), { mode: "event", invitation: null, today, stage: "przed" })).toEqual(["welcome", "gallery"]);
  });

  it("event przed visibleFrom → też welcome i gallery (QR na stołach w dniu wesela)", () => {
    const c = cfg({ gallery: { visibleFrom: "2028-08-18" } });
    const s = visibleSections(c, { mode: "event", invitation: null, today: new Date(2028, 7, 17, 12), stage: "przed" });
    expect(s).toEqual(["welcome", "gallery"]);
  });
});

describe("visibleSections — etapy strony (spec, Cele 2–5)", () => {
  const ap = { time: "13:00", place: null, info: "Obiad i ognisko" };
  const c = cfg({ afterParty: ap });
  const flagged = inv({ afterParty: true });
  const at = (stage: Stage, mode: "public" | "personal" | "event", invitation: Invitation | null = null) =>
    visibleSections(c, { mode, invitation, today, stage });

  it("przed + personal z flagą: poprawiny po noclegu, oś przed RSVP, RSVP ostatnie przed kontaktem, bez galerii", () => {
    expect(at("przed", "personal", flagged)).toEqual([
      "welcome", "ceremony", "reception", "schedule", "bus", "lodging", "afterParty", "gifts", "timeline", "rsvp", "contact",
    ]);
  });

  it("przed + public → z timeline, bez afterParty", () => {
    expect(at("przed", "public")).toContain("timeline");
    expect(at("przed", "public")).not.toContain("afterParty");
  });
  it("przed + personal: afterParty tylko z flagą (i treścią w configu); timeline zawsze", () => {
    expect(at("przed", "personal", flagged)).toContain("afterParty");
    expect(at("przed", "personal", flagged)).toContain("timeline");
    expect(at("przed", "personal", inv())).not.toContain("afterParty");
    expect(visibleSections(cfg(), { mode: "personal", invitation: flagged, today, stage: "przed" })).not.toContain("afterParty");
  });
  it("przed + event → jak dziś", () => {
    expect(at("przed", "event")).toEqual(["welcome", "gallery"]);
  });

  it("wesele + personal → miejsce, program, piosenki, galeria, kontakt", () => {
    expect(at("wesele", "personal", flagged)).toEqual([
      "welcome", "seat", "ceremony", "reception", "schedule", "songs", "gallery", "contact",
    ]);
  });
  it("wesele + event → wyszukiwarka miejsc, plan dnia, piosenki, galeria", () => {
    expect(at("wesele", "event")).toEqual(["welcome", "seat", "schedule", "songs", "gallery"]);
  });
  it("wesele + public → program i kontakt, bez rsvp, gifts, seat, songs, gallery", () => {
    expect(at("wesele", "public")).toEqual(["welcome", "ceremony", "reception", "schedule", "contact"]);
  });

  it("poprawiny + personal z flagą → poprawiny, galeria, kontakt", () => {
    expect(at("poprawiny", "personal", flagged)).toEqual(["welcome", "afterParty", "gallery", "contact"]);
  });
  it("poprawiny + personal bez flagi i public → jak po", () => {
    expect(at("poprawiny", "personal", inv())).toEqual(at("po", "personal", inv()));
    expect(at("poprawiny", "public")).toEqual(at("po", "public"));
  });
  it("poprawiny + event → poprawiny (z Jamem) i galeria", () => {
    expect(at("poprawiny", "event")).toEqual(["welcome", "afterParty", "gallery"]);
  });

  it("po: personal i event → podziękowania i galeria; public → same podziękowania", () => {
    expect(at("po", "personal", flagged)).toEqual(["welcome", "thanks", "gallery"]);
    expect(at("po", "event")).toEqual(["welcome", "thanks", "gallery"]);
    expect(at("po", "public")).toEqual(["welcome", "thanks"]);
  });
});
