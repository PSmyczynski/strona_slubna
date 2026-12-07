import { describe, expect, it } from "vitest";
import type { WeddingConfig } from "./types";
import { headTags, pageDescription, pageTitle, sampleDataProblem } from "./meta";

const cfg = (o: Partial<WeddingConfig> = {}): WeddingConfig => ({
  couple: { bride: "Natalia Paluch", groom: "Piotr Smyczyński", initials: "N & P" },
  date: "2028-08-18",
  rsvpDeadline: null,
  ceremony: null,
  reception: { name: "Sarah", address: "Kuklice", time: null, lat: 50.9, lng: 16.9 },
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

const attr = (html: string, sel: string) => {
  const doc = new DOMParser().parseFromString(`<head>${html}</head>`, "text/html");
  return doc.head.querySelector(sel);
};

describe("tytuł i opis strony z wedding.json", () => {
  it("tytuł: imiona i data", () => {
    expect(pageTitle(cfg())).toBe("Natalia & Piotr — 18.08.2028");
  });
  it("opis: zaproszenie, data słownie i miejsce przyjęcia", () => {
    expect(pageDescription(cfg())).toBe("Zapraszamy na nasz ślub — 18 sierpnia 2028, Sarah, Kuklice.");
  });
});

describe("headTags (podgląd linku w Messengerze, WhatsAppie, SMS)", () => {
  it("z siteUrl: og:image i og:url jako pełne adresy", () => {
    const html = headTags(cfg({ siteUrl: "https://nataliaipiotrek.pl" }), "/");
    expect(attr(html, 'meta[property="og:image"]')!.getAttribute("content")).toBe("https://nataliaipiotrek.pl/og.jpg");
    expect(attr(html, 'meta[property="og:url"]')!.getAttribute("content")).toBe("https://nataliaipiotrek.pl/");
    expect(attr(html, 'meta[property="og:image:width"]')!.getAttribute("content")).toBe("1200");
    expect(attr(html, 'meta[property="og:image:height"]')!.getAttribute("content")).toBe("630");
    expect(attr(html, 'meta[property="og:title"]')!.getAttribute("content")).toBe("Natalia & Piotr — 18.08.2028");
    expect(attr(html, 'meta[property="og:description"]')!.getAttribute("content")).toBe(pageDescription(cfg()));
    expect(attr(html, 'meta[name="description"]')!.getAttribute("content")).toBe(pageDescription(cfg()));
    expect(attr(html, 'meta[property="og:locale"]')!.getAttribute("content")).toBe("pl_PL");
    expect(attr(html, 'meta[name="twitter:card"]')!.getAttribute("content")).toBe("summary_large_image");
  });
  it("adres github.io z podkatalogiem: obraz pod siteUrl", () => {
    const html = headTags(cfg({ siteUrl: "https://ktos.github.io/strona_slubna" }), "/strona_slubna/");
    expect(attr(html, 'meta[property="og:image"]')!.getAttribute("content")).toBe("https://ktos.github.io/strona_slubna/og.jpg");
  });
  it("bez siteUrl: obraz względem ścieżki bazowej, bez og:url", () => {
    const html = headTags(cfg(), "/repo/");
    expect(attr(html, 'meta[property="og:image"]')!.getAttribute("content")).toBe("/repo/og.jpg");
    expect(attr(html, 'meta[property="og:url"]')).toBeNull();
  });
  it("ikony: favicon PNG i ikona ekranu głównego iPhone’a", () => {
    const html = headTags(cfg(), "/");
    expect(attr(html, 'link[rel="icon"]')!.getAttribute("href")).toBe("/favicon-48.png");
    expect(attr(html, 'link[rel="apple-touch-icon"]')!.getAttribute("href")).toBe("/apple-touch-icon.png");
  });
  it("znaki specjalne w treści są bezpieczne w atrybutach", () => {
    const venue = 'Dwór "Pod Lipą" <b>&</b>';
    const html = headTags(cfg({ reception: { ...cfg().reception, name: venue } }), "/");
    expect(html).not.toContain("<b>");
    expect(html).not.toContain('"Pod');
    expect(attr(html, 'meta[name="description"]')!.getAttribute("content")).toContain(venue);
  });
});

describe("sampleDataProblem (ochrona przed publikacją przykładowych danych)", () => {
  it("pole przykladoweDane: true -> komunikat; brak pola -> null", () => {
    expect(sampleDataProblem({ przykladoweDane: true })).toMatch(/przykładowe dane/);
    expect(sampleDataProblem({ przykladoweDane: false })).toBeNull();
    expect(sampleDataProblem({})).toBeNull();
    expect(sampleDataProblem(null)).toBeNull();
  });
});
