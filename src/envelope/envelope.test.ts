import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "../copy";
import { PUBLIC_GREETING, mountEnvelope } from "./envelope";
import { hasSeenEnvelope, markEnvelopeSeen } from "./seen";

function setup() {
  document.body.innerHTML = "";
  const root = document.createElement("div");
  const page = document.createElement("main");
  page.innerHTML = '<section class="hero"><h1>Natalia &amp; Piotr</h1><a href="#rsvp">RSVP</a></section>';
  root.append(page);
  document.body.append(root);
  return { root, page, hero: page.querySelector<HTMLElement>(".hero")! };
}

const base = { greeting: "Kochani Anna i Tomek", initials: "N & P", reducedMotion: false };
const sealButton = (root: HTMLElement) =>
  root.querySelector<HTMLButtonElement>('button[aria-label="Otwórz zaproszenie"]')!;
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("mountEnvelope", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("po kliknięciu koperty Promise się rozwiązuje, a root nie zawiera koperty", async () => {
    const { root } = setup();
    const animate = vi.fn(async () => {});
    const done = mountEnvelope(root, { ...base, animate });
    expect(root.querySelector(".env-stage")).not.toBeNull();
    sealButton(root).click();
    await done;
    expect(animate).toHaveBeenCalledOnce();
    expect(animate.mock.calls[0]).toHaveLength(1);
    expect(root.querySelector(".env-stage")).toBeNull();
  });

  it("koperta to <button> z etykietą „Otwórz zaproszenie”", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, animate: async () => {} });
    expect(sealButton(root).tagName).toBe("BUTTON");
  });

  it("reducedMotion: true → nie wywołuje animate, Promise rozwiązuje się po kliknięciu", async () => {
    const { root } = setup();
    const animate = vi.fn(async () => {});
    const done = mountEnvelope(root, { ...base, reducedMotion: true, animate });
    sealButton(root).click();
    await done;
    expect(animate).not.toHaveBeenCalled();
    expect(root.querySelector(".env-stage")).toBeNull();
  });

  it("animate rzuca wyjątek → Promise i tak się rozwiązuje (fallback)", async () => {
    const { root } = setup();
    const done = mountEnvelope(root, {
      ...base,
      animate: () => {
        throw new Error("brak WAAPI");
      },
    });
    sealButton(root).click();
    await expect(done).resolves.toBeUndefined();
    expect(root.querySelector(".env-stage")).toBeNull();
  });

  it("animate odrzuca Promise → też się rozwiązuje", async () => {
    const { root } = setup();
    const done = mountEnvelope(root, { ...base, animate: () => Promise.reject(new Error("x")) });
    sealButton(root).click();
    await expect(done).resolves.toBeUndefined();
  });

  it("greeting „Kochani Anna i Tomek” jest w DOM", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, animate: async () => {} });
    expect(text(root.querySelector(".env-to"))).toBe("Kochani Anna i Tomek");
    expect(text(root.querySelector(".env-to__script"))).toBe("Kochani");
    expect(text(root.querySelector(".env-to__caps"))).toBe("Anna i Tomek");
  });

  it("powitanie jako para (wejście ogólne): „Zapraszamy” / „NA NASZ ŚLUB”", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, greeting: { script: "Zapraszamy", caps: "NA NASZ ŚLUB" }, animate: async () => {} });
    expect(text(root.querySelector(".env-to__script"))).toBe("Zapraszamy");
    expect(text(root.querySelector(".env-to__caps"))).toBe("NA NASZ ŚLUB");
  });

  it("tekst z arkusza nie jest interpretowany jako HTML", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, greeting: 'Kochani <img src=x onerror="alert(1)">', animate: async () => {} });
    expect(root.querySelector(".env-to img")).toBeNull();
  });

  it("na kopercie tylko powitanie, pieczęć i „Otwórz zaproszenie” — bez imion pary i daty (decyzja pary)", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, animate: async () => {} });
    const stage = root.querySelector(".env-stage")!;
    const front = stage.cloneNode(true) as Element;
    front.querySelector(".env-card")?.remove();   // karta (w kieszeni) to osobna rzecz
    const visible = text(front);
    expect(stage.querySelector(".env-from")).toBeNull();
    expect(visible).not.toMatch(/List miłosny|Natalia|Piotr|2028/i);
    expect(text(root.querySelector(".env-hint"))).toBe("Otwórz zaproszenie");
  });

  it("podwójne kliknięcie uruchamia animację raz", async () => {
    const { root } = setup();
    const animate = vi.fn(async () => {});
    const done = mountEnvelope(root, { ...base, animate });
    sealButton(root).click();
    sealButton(root)?.click();
    root.querySelector<HTMLButtonElement>(".env-hint")?.click();
    await done;
    expect(animate).toHaveBeenCalledOnce();
  });

  it("strona pod kopertą jest inert i bez przewijania, po otwarciu odblokowana, fokus na nagłówku", async () => {
    const { root, page, hero } = setup();
    const done = mountEnvelope(root, { ...base, target: hero, animate: async () => {} });
    expect(page.hasAttribute("inert")).toBe(true);
    expect(document.documentElement.classList.contains("env-locked")).toBe(true);
    sealButton(root).click();
    await done;
    expect(page.hasAttribute("inert")).toBe(false);
    expect(document.documentElement.classList.contains("env-locked")).toBe(false);
    expect(document.activeElement).toBe(hero.querySelector("h1"));
  });

  it("nie zdejmuje inert, które strona miała wcześniej", async () => {
    const { root } = setup();
    const other = document.createElement("aside");
    other.setAttribute("inert", "");
    root.append(other);
    const done = mountEnvelope(root, { ...base, animate: async () => {} });
    sealButton(root).click();
    await done;
    expect(other.hasAttribute("inert")).toBe(true);
  });

  it("karta w kopercie to klon pierwszego ekranu (bez id i bez elementów do fokusu)", () => {
    const { root, hero } = setup();
    hero.id = "start";
    void mountEnvelope(root, { ...base, target: hero, animate: async () => {} });
    const card = root.querySelector(".env-card")!;
    expect(text(card.querySelector("h1"))).toBe("Natalia & Piotr");
    expect(card.querySelector("#start")).toBeNull();
    expect(card.hasAttribute("inert")).toBe(true);
  });

  it("pierwsza wizyta: brak „Pomiń”; po otwarciu zapamiętane", async () => {
    const { root } = setup();
    const done = mountEnvelope(root, { ...base, animate: async () => {} });
    expect(root.querySelector(".env-skip")).toBeNull();
    sealButton(root).click();
    await done;
    expect(hasSeenEnvelope()).toBe(true);
  });

  it("kolejna wizyta: „Pomiń” pomija animację i rozwiązuje Promise", async () => {
    markEnvelopeSeen();
    const { root } = setup();
    const animate = vi.fn(async () => {});
    const done = mountEnvelope(root, { ...base, animate });
    const skip = root.querySelector<HTMLButtonElement>(".env-skip")!;
    expect(text(skip)).toBe("Pomiń");
    skip.click();
    await done;
    expect(animate).not.toHaveBeenCalled();
    expect(root.querySelector(".env-stage")).toBeNull();
  });

  it("wyjątek przy przygotowaniu animacji (klon karty) → Promise się rozwiązuje, strona odblokowana, koperta usunięta", async () => {
    const { root, page, hero } = setup();
    const done = mountEnvelope(root, { ...base, target: hero, animate: async () => {} });
    hero.cloneNode = () => {
      throw new Error("klon się nie udał");
    };
    sealButton(root).click();
    await expect(done).resolves.toBeUndefined();
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(page.hasAttribute("inert")).toBe(false);
    expect(document.documentElement.classList.contains("env-locked")).toBe(false);
  });

  it("wyjątek przy montowaniu (pierwszy klon) → koperta i tak działa, otwarcie odblokowuje stronę", async () => {
    const { root, page, hero } = setup();
    let calls = 0;
    const orig = hero.cloneNode.bind(hero);
    hero.cloneNode = (deep?: boolean) => {
      if (calls++ === 0) throw new Error("klon się nie udał");
      return orig(deep);
    };
    const done = mountEnvelope(root, { ...base, target: hero, animate: async () => {} });
    expect(page.hasAttribute("inert")).toBe(true);
    sealButton(root).click();
    await expect(done).resolves.toBeUndefined();
    expect(page.hasAttribute("inert")).toBe(false);
  });

  it("domyślna animacja (bez animate, pełny ruch) w środowisku bez WAAPI → przenikanie i koniec", async () => {
    const { root, page, hero } = setup();
    const done = mountEnvelope(root, { ...base, target: hero });
    sealButton(root).click();
    await expect(done).resolves.toBeUndefined();
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(page.hasAttribute("inert")).toBe(false);
    expect(document.activeElement?.tagName).toBe("H1");
  });

  it("po otwarciu pierwszy ekran nie zostaje z will-change (klasa env-flip-target zdjęta)", async () => {
    const { root, hero } = setup();
    const done = mountEnvelope(root, { ...base, target: hero, animate: async () => {} });
    expect(hero.classList.contains("env-flip-target")).toBe(true);
    sealButton(root).click();
    await done;
    await new Promise((r) => setTimeout(r, 200));
    expect(hero.classList.contains("env-flip-target")).toBe(false);
  });

  it("teksty dla gości pochodzą z src/copy.ts", () => {
    markEnvelopeSeen();
    const { root } = setup();
    void mountEnvelope(root, { ...base, animate: async () => {} });
    const stage = root.querySelector(".env-stage")!;
    expect(stage.getAttribute("aria-label")).toBe(copy.envelope.dialogLabel("N & P"));
    expect(root.querySelector(".env-seal")!.getAttribute("aria-label")).toBe(copy.envelope.open);
    expect(text(root.querySelector(".env-hint"))).toBe(copy.envelope.hint);
    expect(text(root.querySelector(".env-skip"))).toBe(copy.envelope.skip);
    expect(PUBLIC_GREETING).toEqual(copy.envelope.publicGreeting);
  });
});

describe("mountEnvelope — gesty", () => {
  it("przewijanie gestem / kółkiem na scenie jest blokowane, dopóki koperta jest na ekranie", () => {
    const { root } = setup();
    void mountEnvelope(root, { ...base, animate: async () => {} });
    const stage = root.querySelector(".env-stage")!;
    for (const type of ["touchmove", "wheel"]) {
      const e = new Event(type, { cancelable: true, bubbles: true });
      stage.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    }
  });
});
