import { describe, expect, it } from "vitest";
import type { WeddingConfig } from "../config/types";
import { googleCalendarUrl, icsDataUrl, icsText, weddingEvent } from "./calendar";

const cfg = (o: Partial<WeddingConfig> = {}): WeddingConfig => ({
  couple: { bride: "Natalia Paluch", groom: "Piotr Smyczyński", initials: "N & P" },
  date: "2028-08-18",
  rsvpDeadline: null,
  ceremony: { name: "Kościół pw. św. Jadwigi", address: "ul. Przykładowa 1, Kąty Wrocławskie", time: "15:00", lat: 51, lng: 16.7 },
  reception: { name: "Sarah", address: "Kuklice", time: "17:00", lat: 50.9, lng: 16.9 },
  schedule: [],
  bus: { info: null, stops: [] },
  lodging: { info: null },
  gifts: { text: null },
  gallery: { visibleFrom: null },
  contact: [],
  apiUrl: null,
  siteUrl: null,
  ...o,
});
const URL_ = "https://nataliaipiotrek.pl/";

describe("weddingEvent", () => {
  it("od godziny ceremonii (czas polski, lato) do 4:00 następnego dnia; miejsce = kościół", () => {
    const e = weddingEvent(cfg(), URL_);
    expect(e.allDay).toBe(false);
    expect(e.start.toISOString()).toBe("2028-08-18T13:00:00.000Z");
    expect(e.end.toISOString()).toBe("2028-08-19T02:00:00.000Z");
    expect(e.title).toBe("Natalia & Piotr — ślub");
    expect(e.location).toBe("Kościół pw. św. Jadwigi, ul. Przykładowa 1, Kąty Wrocławskie");
    expect(e.description).toBe(
      "Ceremonia 15:00: Kościół pw. św. Jadwigi, ul. Przykładowa 1, Kąty Wrocławskie\n" +
        "Przyjęcie od 17:00: Sarah, Kuklice\n" +
        "Zaproszenie: https://nataliaipiotrek.pl/",
    );
  });
  it("zimą przesunięcie +1 h; bez ceremonii start i miejsce z przyjęcia", () => {
    const e = weddingEvent(cfg({ date: "2028-01-15", ceremony: null }), URL_);
    expect(e.start.toISOString()).toBe("2028-01-15T16:00:00.000Z");
    expect(e.location).toBe("Sarah, Kuklice");
    expect(e.description.startsWith("Przyjęcie od 17:00")).toBe(true);
  });
  it("bez żadnej godziny: wydarzenie całodniowe", () => {
    const e = weddingEvent(cfg({ ceremony: null, reception: { ...cfg().reception, time: null } }), URL_);
    expect(e.allDay).toBe(true);
    expect(e.date).toBe("2028-08-18");
    expect(e.description).toBe("Przyjęcie: Sarah, Kuklice\nZaproszenie: https://nataliaipiotrek.pl/");
  });
});

describe("googleCalendarUrl", () => {
  it("szablon wydarzenia z datami w UTC, tytułem, miejscem i opisem", () => {
    const u = new URL(googleCalendarUrl(weddingEvent(cfg(), URL_)));
    expect(u.origin + u.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(u.searchParams.get("action")).toBe("TEMPLATE");
    expect(u.searchParams.get("dates")).toBe("20280818T130000Z/20280819T020000Z");
    expect(u.searchParams.get("text")).toBe("Natalia & Piotr — ślub");
    expect(u.searchParams.get("location")).toContain("Kościół");
    expect(u.searchParams.get("details")).toContain("Przyjęcie od 17:00");
  });
  it("całodniowe: daty bez godzin, koniec następnego dnia", () => {
    const e = weddingEvent(cfg({ ceremony: null, reception: { ...cfg().reception, time: null } }), URL_);
    expect(new URL(googleCalendarUrl(e)).searchParams.get("dates")).toBe("20280818/20280819");
  });
});

describe("icsText", () => {
  const now = new Date("2026-12-07T10:20:30Z");

  it("VCALENDAR/VEVENT, CRLF, czasy UTC, stały UID, znaki specjalne ucieczką", () => {
    const ics = icsText(weddingEvent(cfg(), URL_), now);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("\r\nDTSTART:20280818T130000Z\r\n");
    expect(unfolded).toContain("\r\nDTEND:20280819T020000Z\r\n");
    expect(unfolded).toContain("\r\nDTSTAMP:20261207T102030Z\r\n");
    expect(unfolded).toContain("\r\nUID:slub-2028-08-18@nataliaipiotrek.pl\r\n");
    expect(unfolded).toContain("\r\nSUMMARY:Natalia & Piotr — ślub\r\n");
    expect(unfolded).toContain("\r\nLOCATION:Kościół pw. św. Jadwigi\\, ul. Przykładowa 1\\, Kąty Wrocławskie\r\n");
    expect(unfolded).toContain("DESCRIPTION:Ceremonia 15:00: Kościół pw. św. Jadwigi\\, ul. Przykładowa 1\\, Kąty Wrocławskie\\nPrzyjęcie");
  });
  it("wiersze dłuższe niż 75 bajtów są łamane (bez rozcinania polskich liter)", () => {
    const ics = icsText(weddingEvent(cfg(), URL_), now);
    const enc = new TextEncoder();
    for (const line of ics.split("\r\n")) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(ics).not.toContain("�");
  });
  it("całodniowe: DTSTART/DTEND jako daty", () => {
    const e = weddingEvent(cfg({ ceremony: null, reception: { ...cfg().reception, time: null } }), URL_);
    const ics = icsText(e, now);
    expect(ics).toContain("\r\nDTSTART;VALUE=DATE:20280818\r\n");
    expect(ics).toContain("\r\nDTEND;VALUE=DATE:20280819\r\n");
  });
  it("icsDataUrl: link data: z typem text/calendar, który da się odczytać z powrotem", () => {
    const ev = weddingEvent(cfg(), URL_);
    const url = icsDataUrl(ev, now);
    expect(url.startsWith("data:text/calendar;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(url.slice(url.indexOf(",") + 1))).toBe(icsText(ev, now));
  });
});
