import { describe, expect, it } from "vitest";
import type { Invitation } from "../api/types";
import type { WeddingConfig } from "../config/types";
import { visibleSections } from "./sections";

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
    const s = visibleSections(cfg({ lodging: { info: null } }), { mode: "public", invitation: null, today });
    expect(s).not.toContain("lodging");
    expect(s).not.toContain("gallery");
    expect(s).toContain("rsvp");
  });

  it("public, pełny config → kolejność jak w specu 7.3 (bez galerii)", () => {
    const s = visibleSections(cfg(), { mode: "public", invitation: null, today });
    expect(s).toEqual(["welcome", "ceremony", "reception", "schedule", "bus", "lodging", "rsvp", "gifts", "contact"]);
  });

  it("personal, pełny config i zaproszenie z autobusem i noclegiem → wszystkie sekcje w kolejności 7.3", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: inv(), today });
    expect(s).toEqual([
      "welcome", "ceremony", "reception", "schedule", "bus", "lodging", "rsvp", "gifts", "gallery", "contact",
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
    expect(visibleSections(empty, { mode: "public", invitation: null, today })).toEqual(["welcome", "reception", "rsvp"]);
  });

  it("personal z invitation.bus = false i ustawionym bus.info → bez bus", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: inv({ bus: false }), today });
    expect(s).not.toContain("bus");
    expect(s).toContain("lodging");
  });

  it("personal z invitation.lodging = true, ale bez lodging.info → bez lodging", () => {
    const s = visibleSections(cfg({ lodging: { info: null } }), { mode: "personal", invitation: inv(), today });
    expect(s).not.toContain("lodging");
  });

  it("personal bez zaproszenia (null) → bez bus/lodging (zależą od zaproszenia)", () => {
    const s = visibleSections(cfg(), { mode: "personal", invitation: null, today });
    expect(s).not.toContain("bus");
    expect(s).not.toContain("lodging");
  });

  it("personal, gallery.visibleFrom = 2028-08-18: dzień wcześniej bez galerii, w dniu wesela jest", () => {
    const c = cfg({ gallery: { visibleFrom: "2028-08-18" } });
    const before = visibleSections(c, { mode: "personal", invitation: inv(), today: new Date("2028-08-17T21:59:00Z") /* 23:59 w Warszawie */ });
    const on = visibleSections(c, { mode: "personal", invitation: inv(), today: new Date("2028-08-17T22:01:00Z") /* 00:01 w Warszawie */ });
    expect(before).not.toContain("gallery");
    expect(on).toContain("gallery");
  });

  it("event → dokładnie welcome i gallery", () => {
    expect(visibleSections(cfg(), { mode: "event", invitation: null, today })).toEqual(["welcome", "gallery"]);
  });

  it("event przed visibleFrom → też welcome i gallery (QR na stołach w dniu wesela)", () => {
    const c = cfg({ gallery: { visibleFrom: "2028-08-18" } });
    const s = visibleSections(c, { mode: "event", invitation: null, today: new Date(2028, 7, 17, 12) });
    expect(s).toEqual(["welcome", "gallery"]);
  });
});
