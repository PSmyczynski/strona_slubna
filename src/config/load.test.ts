import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./load";

const valid = {
  couple: { bride: "Natalia Paluch", groom: "Piotr Smyczyński", initials: "N & P" },
  date: "2028-08-18",
  rsvpDeadline: null,
  ceremony: null,
  reception: { name: "Sarah", address: "Kuklice", time: null, lat: 50.9558957, lng: 16.9459974 },
  schedule: [],
  bus: { info: null, stops: [] },
  lodging: { info: null },
  gifts: { text: null },
  gallery: { visibleFrom: null },
  contact: [],
  apiUrl: null,
};

describe("loadConfig", () => {
  it("zwraca datę ślubu", () => {
    expect(loadConfig(valid).date).toBe("2028-08-18");
  });

  it("poprawiny, podziękowania i parking: brak → null, place opcjonalne", () => {
    const c = loadConfig(valid);
    expect(c.afterParty).toBeNull();
    expect(c.thanks).toEqual({ text: null });
    expect(c.reception.parking).toBeNull();
    const a = loadConfig({ ...valid, afterParty: { time: "13:00", info: " Obiad " }, thanks: { text: "Dzięki" } });
    expect(a.afterParty).toEqual({ time: "13:00", place: null, info: "Obiad" });
    expect(a.thanks?.text).toBe("Dzięki");
    expect(() => loadConfig({ ...valid, afterParty: { place: { name: "X" } } })).toThrow(ConfigError);
  });

  it("zamienia pusty string na null", () => {
    expect(loadConfig({ ...valid, lodging: { info: "" } }).lodging.info).toBeNull();
  });

  it("rzuca ConfigError wskazującym pole, gdy brak reception", () => {
    const run = () => loadConfig({ ...valid, reception: undefined });
    expect(run).toThrow(ConfigError);
    expect(run).toThrow(/reception/);
  });

  it("odfiltrowuje puste przystanki", () => {
    const cfg = loadConfig({ ...valid, bus: { info: null, stops: ["Oleśnica", " "] } });
    expect(cfg.bus.stops).toEqual(["Oleśnica"]);
  });
});

describe("siteUrl", () => {
  it("usuwa końcowy ukośnik", () => {
    expect(loadConfig({ ...valid, siteUrl: "https://nataliaipiotrek.pl/" }).siteUrl).toBe("https://nataliaipiotrek.pl");
  });
  it("brak pola => null", () => {
    expect(loadConfig(valid).siteUrl).toBeNull();
  });
});

describe("siteUrl — walidacja", () => {
  it.each(["nataliaipiotrek.pl", "ftp://x.pl", "https://x.pl/?a=1", "https://x.pl/#a", "javascript:alert(1)", "https://u:p@x.pl"])("odrzuca %s", (v) => {
    const run = () => loadConfig({ ...valid, siteUrl: v });
    expect(run).toThrow(ConfigError);
    expect(run).toThrow(/siteUrl.*https:\/\/nataliaipiotrek\.pl/);
  });
  it("akceptuje podścieżkę", () => {
    expect(loadConfig({ ...valid, siteUrl: "https://piotr.github.io/repo/" }).siteUrl).toBe("https://piotr.github.io/repo");
  });
});

describe("daty — prawdziwy kalendarz", () => {
  it.each(["2028-13-45", "2028-02-30", "2027-02-29", "2028-00-10", "2028-04-31"])("odrzuca %s z nazwą pola", (v) => {
    expect(() => loadConfig({ ...valid, date: v })).toThrow(/date/);
    expect(() => loadConfig({ ...valid, rsvpDeadline: v })).toThrow(/rsvpDeadline/);
    expect(() => loadConfig({ ...valid, gallery: { visibleFrom: v } })).toThrow(/gallery\.visibleFrom/);
    expect(() => loadConfig({ ...valid, date: v })).toThrow(ConfigError);
  });
  it("akceptuje 29 lutego w roku przestępnym", () => {
    expect(loadConfig({ ...valid, date: "2028-02-29" }).date).toBe("2028-02-29");
  });
});
