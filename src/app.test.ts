import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api/types";
import type { Api, Invitation } from "./api/types";
import type { WeddingConfig } from "./config/types";
import { copy, galleryCopy } from "./copy";
import { startApp } from "./app";
import { weddingStart } from "./page/countdown";
import { renderPage } from "./page/render";
import { dayCopy } from "./page/day-copy";

/** Moduły RSVP i galerii — prawdziwe, chyba że test każe im rzucić przy montażu. */
const broken = vi.hoisted(() => ({ rsvp: false, gallery: false }));
vi.mock("./rsvp/form", async (importOriginal) => {
  const real = await importOriginal<typeof import("./rsvp/form")>();
  return {
    ...real,
    mountRsvp: (...a: Parameters<typeof real.mountRsvp>) => {
      if (broken.rsvp) throw new Error("test: mountRsvp");
      real.mountRsvp(...a);
    },
  };
});
vi.mock("./gallery/gallery", async (importOriginal) => {
  const real = await importOriginal<typeof import("./gallery/gallery")>();
  return {
    ...real,
    mountGallery: (...a: Parameters<typeof real.mountGallery>) => {
      if (broken.gallery) throw new Error("test: mountGallery");
      real.mountGallery(...a);
    },
  };
});

const config: WeddingConfig = {
  couple: { bride: "Natalia Paluch", groom: "Piotr Smyczyński", initials: "N & P" },
  date: "2028-08-18",
  rsvpDeadline: "2028-06-30",
  ceremony: { name: "Kościół pw. św. Anny", address: "Kąty Wrocławskie", time: "15:00", lat: 51.03, lng: 16.77 },
  reception: { name: "Sarah", address: "Kuklice", time: "17:00", lat: 50.9558957, lng: 16.9459974 },
  schedule: [{ time: "15:00", label: "Ślub w kościele" }],
  bus: { info: "Autobus spod kościoła na salę", stops: ["Wrocław, Dworzec Główny"] },
  lodging: { info: "Pokoje w Sarah" },
  gifts: { text: "Zamiast kwiatów — wino" },
  gallery: { visibleFrom: null },
  contact: [{ name: "Natalia", phone: "+48 600 000 000" }],
  apiUrl: null,
  siteUrl: null,
};

const anna: Invitation = {
  code: "K7M2PQX",
  envelopeName: "Kochani Anna i Marek",
  people: [
    { id: "p1", name: "Anna" },
    { id: "p2", name: "Marek" },
  ],
  plusOne: false,
  bus: false,
  lodging: true,
  response: null,
};

function fakeApi(getInvitation: Api["getInvitation"]): Api & { getInvitation: ReturnType<typeof vi.fn> } {
  return {
    getInvitation: vi.fn(getInvitation),
    submitRsvp: vi.fn(async () => ({ ok: true as const, submittedAt: "2027-01-01T00:00:00Z" })),
    listPhotos: vi.fn(async () => []),
    deletePhoto: vi.fn(async () => {}),
    getDay: vi.fn(async () => ({ hall: null, mine: [], directory: null, jamUrl: null })),
    requestSong: vi.fn(async () => {}),
    uploadPhoto: vi.fn(async () => {
      throw new ApiError("server");
    }),
  } as Api & { getInvitation: ReturnType<typeof vi.fn> };
}

const now = () => new Date(2027, 0, 10, 12);
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

async function waitFor<T>(fn: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("waitFor: timeout");
    await new Promise((r) => setTimeout(r, 10));
  }
}

const seal = (root: HTMLElement) =>
  waitFor(() => root.querySelector<HTMLButtonElement>('.env-stage button[aria-label="Otwórz zaproszenie"]'));

/** Sekcje widoczne dla gościa (bez atrybutu hidden), w kolejności w DOM. */
const visible = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>("[data-section]")].filter((s) => !s.closest("[hidden]")).map((s) => s.dataset.section);

const robots = () => document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content ?? null;

let root: HTMLElement;
/** zatrzymuje licznik stron z poprzedniego testu */
let teardown: AbortController;

beforeEach(() => {
  document.body.innerHTML = "";
  document.head.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove());
  document.documentElement.className = "";
  localStorage.clear();
  root = document.createElement("div");
  document.body.append(root);
  teardown = new AbortController();
  broken.rsvp = broken.gallery = false;
});
afterEach(() => {
  teardown.abort();
  vi.restoreAllMocks();
});

describe("startApp", () => {
  it("?z=K7M2PQX → koperta z imionami, po otwarciu „Kochani” + nazwa z atrapy i formularz RSVP", async () => {
    const api = fakeApi(async () => anna);
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    const button = await seal(root);
    expect(text(root.querySelector(".env-stage"))).toContain("Anna i Marek");
    button.click();
    await done;
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(api.getInvitation).toHaveBeenCalledWith("K7M2PQX");
    expect(text(root.querySelector("[data-section=welcome]"))).toContain("Kochani Anna i Marek");
    expect(root.querySelector("[data-section=rsvp] form")).not.toBeNull();
    // autobus: zaproszenie bez autobusu → sekcji nie ma; nocleg: jest
    expect(visible(root)).not.toContain("bus");
    expect(visible(root)).toContain("lodging");
    expect(visible(root)).not.toContain("gallery");   // galeria dopiero od dnia wesela
  });

  it('search="" → komunikat o kodzie QR, bez formularza i bez galerii', async () => {
    const api = fakeApi(async () => anna);
    const done = startApp({ signal: teardown.signal, root, search: "", config, api, now });
    (await seal(root)).click();
    await done;
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.publicRsvp);
    expect(root.querySelector("form")).toBeNull();
    expect(visible(root)).not.toContain("gallery");
    expect(api.getInvitation).not.toHaveBeenCalled();
  });

  it("?z=ZZZZZZZ (atrapa zwraca null) → „Nie znaleźliśmy zaproszenia…”, koperta ogólna", async () => {
    const api = fakeApi(async () => null);
    const done = startApp({ signal: teardown.signal, root, search: "?z=ZZZZZZZ", config, api, now });
    await seal(root);
    expect(text(root.querySelector(".env-stage"))).toContain(copy.envelope.publicGreeting.script);
    root.querySelector<HTMLButtonElement>('.env-stage button[aria-label="Otwórz zaproszenie"]')!.click();
    await done;
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.unknownCode);
    expect(root.querySelector("form")).toBeNull();
    expect(visible(root)).not.toContain("gallery");
  });

  it("?z=ABC → ten sam komunikat, bez pytania API", async () => {
    const api = fakeApi(async () => anna);
    const done = startApp({ signal: teardown.signal, root, search: "?z=ABC", config, api, now });
    (await seal(root)).click();
    await done;
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.unknownCode);
    expect(root.querySelector("form")).toBeNull();
    expect(api.getInvitation).not.toHaveBeenCalled();
  });

  it('API rzuca ApiError("network") → koperta ogólna, sekcje z configu widoczne, w RSVP copy.apiDown', async () => {
    const api = fakeApi(async () => {
      throw new ApiError("network");
    });
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    await seal(root);
    const stage = text(root.querySelector(".env-stage"));
    expect(stage).toContain(copy.envelope.publicGreeting.script);
    expect(stage).toContain(copy.envelope.publicGreeting.caps);
    root.querySelector<HTMLButtonElement>('.env-stage button[aria-label="Otwórz zaproszenie"]')!.click();
    await done;
    expect(visible(root)).toEqual(["welcome", "ceremony", "reception", "schedule", "bus", "lodging", "gifts", "timeline", "rsvp", "contact"]);
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.apiDown);
    expect(root.querySelector("form")).toBeNull();
    expect(text(root.querySelector("[data-section=ceremony]"))).toContain("Kościół pw. św. Anny");
  });

  it("API wolniejsze niż limit oczekiwania → koperta ogólna od razu, RSVP „wczytuje”, formularz po odpowiedzi", async () => {
    let answer!: (i: Invitation) => void;
    const api = fakeApi(() => new Promise<Invitation>((r) => (answer = r)));
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now, inviteWaitMs: 20 });
    await seal(root);
    expect(text(root.querySelector(".env-stage"))).toContain(copy.envelope.publicGreeting.script);
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.page.rsvpLoading);
    root.querySelector<HTMLButtonElement>('.env-stage button[aria-label="Otwórz zaproszenie"]')!.click();
    await done;
    expect(root.querySelector("form")).toBeNull();
    answer(anna);
    await waitFor(() => root.querySelector("[data-section=rsvp] form"));
    expect(text(root.querySelector("[data-section=welcome]"))).toContain("Kochani Anna i Marek");
    expect(visible(root)).not.toContain("gallery");   // galeria dopiero od dnia wesela
  });

  it("apiDown → „Spróbuj ponownie” pyta API jeszcze raz i pokazuje formularz; komunikat w regionie status, fokus zostaje w sekcji", async () => {
    let fail = true;
    let answer: ((i: Invitation) => void) | null = null;
    const api = fakeApi(() => (fail ? Promise.reject(new ApiError("network")) : new Promise<Invitation>((r) => (answer = r))));
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    (await seal(root)).click();
    await done;
    const rsvp = root.querySelector<HTMLElement>("[data-section=rsvp]")!;
    const status = rsvp.querySelector('[role="status"]')!;
    expect(text(status)).toBe(copy.apiDown);

    fail = false;
    const retry = rsvp.querySelector<HTMLButtonElement>("button")!;
    retry.focus();
    retry.click();
    // ten sam region status (czytnik ogłasza zmianę), przycisk zniknął — fokus na nagłówku karty, nie na <body>
    expect(status.isConnected).toBe(true);
    expect(text(status)).toBe(copy.page.rsvpLoading);
    expect(retry.isConnected).toBe(false);
    expect(document.activeElement).toBe(rsvp.querySelector("h2"));

    (await waitFor(() => answer))(anna);
    await waitFor(() => rsvp.querySelector("form"));
    expect(api.getInvitation).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(rsvp.querySelector(".rsvp-card h2"));
  });

  it("mountRsvp rzuca → koperta i tak się otwiera, sekcje się pojawiają, w RSVP komunikat zamiast formularza", async () => {
    broken.rsvp = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const api = fakeApi(async () => anna);
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    const button = await seal(root);
    expect(text(root.querySelector(".env-stage"))).toContain("Anna i Marek");
    expect(root.querySelectorAll("main .rv:not(.in)").length).toBeGreaterThan(0);
    button.click();
    await done;
    expect(root.querySelectorAll("main .rv:not(.in)")).toHaveLength(0);   // pojawianie się sekcji ruszyło
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.apiDown);
    expect(root.querySelector("form")).toBeNull();
    expect(text(root.querySelector("[data-section=welcome]"))).toContain("Kochani Anna i Marek");
    expect(error).toHaveBeenCalled();
  });

  it("mountRsvp rzuca po otwarciu koperty (wolne API) → komunikat w RSVP, bez odrzuconej obietnicy", async () => {
    broken.rsvp = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    let answer!: (i: Invitation) => void;
    const api = fakeApi(() => new Promise<Invitation>((r) => (answer = r)));
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now, inviteWaitMs: 20 });
    (await seal(root)).click();
    await done;
    answer(anna);
    await waitFor(() => text(root.querySelector("[data-section=rsvp]")).includes(copy.apiDown));
    expect(text(root.querySelector("[data-section=welcome]"))).toContain("Kochani Anna i Marek");
    expect(error).toHaveBeenCalled();
  });

  it("mountGallery rzuca (dzień wesela) → w galerii komunikat, reszta strony zostaje", async () => {
    broken.gallery = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now: () => new Date("2028-08-18T10:00:00Z") });
    await waitFor(() => text(root.querySelector("[data-section=gallery]")).includes(galleryCopy.loadError));
    expect(visible(root)).toContain("schedule");
  });

  it("nieoczekiwany błąd przy pokazywaniu zaproszenia → komunikat z „Spróbuj ponownie”, koperta i tak się otwiera", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const api = fakeApi(async () => ({ ...anna, people: undefined as unknown as Invitation["people"] }));
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    (await seal(root)).click();
    await done;
    expect(text(root.querySelector("[data-section=rsvp]"))).toContain(copy.apiDown);
    expect(root.querySelector("[data-section=rsvp] button")).not.toBeNull();
    expect(root.querySelectorAll("main .rv:not(.in)")).toHaveLength(0);
  });

  it("?g=WESELE28 → bez koperty, tylko powitanie i galeria", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?g=WESELE28", config, api, now });
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(visible(root)).toEqual(["welcome", "gallery"]);
    expect(text(root.querySelector("[data-section=gallery]"))).toContain("Wasze zdjęcia");
    expect(api.listPhotos).toHaveBeenCalledWith("WESELE28");
    expect(api.getInvitation).not.toHaveBeenCalled();
  });

  it("meta robots noindex tylko dla wejść ?z= i ?g=", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?g=WESELE28", config, api, now });
    expect(robots()).toBe("noindex");

    document.head.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove());
    root.replaceChildren();
    const pub = startApp({ signal: teardown.signal, root, search: "", config, api, now });
    (await seal(root)).click();
    await pub;
    expect(robots()).toBeNull();

    root.replaceChildren();
    const bad = startApp({ signal: teardown.signal, root, search: "?z=ABC", config, api, now });
    (await seal(root)).click();
    await bad;
    expect(robots()).toBe("noindex");
  });

  it("jedno h1 (pierwszy ekran), sekcje z nagłówkami h2, link do map bez iframe", async () => {
    const api = fakeApi(async () => anna);
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    (await seal(root)).click();
    await done;
    expect(root.querySelectorAll("h1")).toHaveLength(1);
    expect(root.querySelector("[data-section=welcome] h1")).not.toBeNull();
    for (const id of ["ceremony", "reception", "schedule", "lodging", "gifts", "contact"]) {
      expect(root.querySelector(`[data-section=${id}] h2`), id).not.toBeNull();
    }
    for (const id of ["ceremony", "reception", "schedule", "lodging", "rsvp", "gifts", "contact"]) {
      const label = root.querySelector(`[data-section=${id}]`)!.getAttribute("aria-labelledby");
      expect(label && text(document.getElementById(label)), id).toBeTruthy();
    }
    expect(text(document.getElementById("rsvp-h"))).toBe(copy.rsvp.title);
    expect(root.querySelector("iframe")).toBeNull();
    const maps = [...root.querySelectorAll<HTMLAnchorElement>("a[href*='google.com/maps']")].map((a) => a.href);
    expect(maps).toContain("https://www.google.com/maps/search/?api=1&query=50.9558957,16.9459974");
    expect(root.querySelector("main")).not.toBeNull();
    expect(root.querySelector("footer")).not.toBeNull();
  });
});

describe("pas z odliczaniem", () => {
  afterEach(() => vi.useRealTimers());

  it("znika, gdy ślub się zacznie, a licznik staje", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(weddingStart(config).getTime() - 1500);
    renderPage(root, { config, event: false, stage: "przed", now: () => new Date(), reducedMotion: true, signal: teardown.signal });
    const band = root.querySelector<HTMLElement>("[data-part=countdown]")!;
    const seconds = () => band.querySelectorAll(".count__u b")[3].textContent;
    expect(band.hidden).toBe(false);
    expect(seconds()).toBe("01");
    vi.advanceTimersByTime(1000);
    expect(band.hidden).toBe(false);
    expect(seconds()).toBe("00");
    vi.advanceTimersByTime(600);
    expect(band.hidden).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ma „Dodaj do kalendarza”: Kalendarz Google i plik .ics (bez kodu zaproszenia w opisie)", () => {
    renderPage(root, { config, event: false, stage: "przed", now: () => new Date("2027-01-01T12:00:00Z"), reducedMotion: true, signal: teardown.signal });
    const band = root.querySelector<HTMLElement>("[data-part=countdown]")!;
    expect(band.textContent).toContain(copy.page.calendar.title);
    const google = band.querySelector<HTMLAnchorElement>('a[href^="https://calendar.google.com/"]')!;
    expect(google.textContent).toBe(copy.page.calendar.google);
    expect(google.target).toBe("_blank");
    const ics = band.querySelector<HTMLAnchorElement>("a[download]")!;
    expect(ics.getAttribute("download")).toBe("slub.ics");
    expect(ics.getAttribute("href")!.startsWith("data:text/calendar;charset=utf-8,")).toBe(true);
    expect(ics.textContent).toBe(copy.page.calendar.ics);
    expect(decodeURIComponent(ics.getAttribute("href")!)).not.toContain("?z=");
  });
});

describe("etapy strony", () => {
  const ap = { ...config, afterParty: { time: "13:00", place: null, info: "Obiad i ognisko" }, thanks: { text: null } };
  const at = (iso: string) => () => new Date(iso);
  const wesele = at("2028-08-18T10:00:00Z");
  const down = () => Promise.reject(new ApiError("network"));
  /** linia poprawin na osi „Jak zmieni się strona” widoczna */
  const apLine = () =>
    [...root.querySelectorAll("[data-section=timeline] li")].some((li) => !li.hasAttribute("hidden") && text(li).includes(copy.page.timeline.afterParty));

  it("przed: osobiste z flagą → sekcja poprawin i linia poprawin na osi; ogólne → oś bez tej linii", async () => {
    const api = fakeApi(async () => ({ ...anna, afterParty: true }));
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config: ap, api, now });
    (await seal(root)).click();
    await done;
    expect(visible(root)).toContain("afterParty");
    expect(text(root.querySelector("[data-section=afterParty]"))).toContain("Obiad i ognisko");
    expect(apLine()).toBe(true);
    expect(root.querySelector("[data-section=rsvp] input[name=ap-p1]")).not.toBeNull();

    root.replaceChildren();
    const pub = startApp({ signal: teardown.signal, root, search: "", config: ap, api, now });
    (await seal(root)).click();
    await pub;
    expect(visible(root)).toContain("timeline");
    expect(visible(root)).not.toContain("afterParty");
    expect(apLine()).toBe(false);
  });

  it("wesele, osobiste: bez koperty i licznika; miejsce, program, piosenki; getDay odrzuca → komunikat z ponowieniem", async () => {
    const api = fakeApi(async () => anna);
    api.getDay = vi.fn(down);
    await startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config: ap, api, now: wesele });
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(root.querySelector("[data-part=countdown]")).toBeNull();
    expect(visible(root)).toEqual(["welcome", "seat", "ceremony", "reception", "schedule", "songs", "gallery", "contact"]);
    const seat = root.querySelector("[data-section=seat]")!;
    await waitFor(() => text(seat).includes("Nie możemy teraz wczytać"));
    expect([...seat.querySelectorAll("button")].some((b) => b.textContent === copy.page.retry)).toBe(true);
    expect(text(root.querySelector("[data-section=ceremony]"))).toContain("Kościół pw. św. Anny");
    expect(text(root.querySelector("[data-section=welcome]"))).toContain(copy.page.hero.byStage.wesele.caps);
  });

  it("wesele, API nie odpowiada wcale: link osobisty → sekcje z configu i sekcja miejsca z komunikatem", async () => {
    const api = fakeApi(down);
    api.getDay = vi.fn(down);
    await startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config: ap, api, now: wesele });
    expect(visible(root)).toContain("seat");
    expect(visible(root)).toContain("schedule");
    await waitFor(() => text(root.querySelector("[data-section=seat]")).includes("Nie możemy teraz wczytać"));
  });

  it("wesele, QR ze stołu: miejsce, plan dnia, piosenki, galeria", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?g=WESELE28", config: ap, api, now: wesele });
    expect(visible(root)).toEqual(["welcome", "seat", "schedule", "songs", "gallery"]);
    expect(api.getDay).toHaveBeenCalledWith("WESELE28");
    await waitFor(() => text(root.querySelector("[data-section=seat] h2")) === dayCopy.seat.searchTitle);
  });

  it("wesele, strona ogólna: bez koperty, bez RSVP i miejsc", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "", config: ap, api, now: wesele });
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(visible(root)).toEqual(["welcome", "ceremony", "reception", "schedule", "contact"]);
    expect(api.getDay).not.toHaveBeenCalled();
  });

  it("poprawiny: QR → poprawiny z Jamem i galeria; osobiste bez flagi → jak po (bez pytania o dzień)", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?g=WESELE28", config: ap, api, now: at("2028-08-19T10:00:00Z") });
    expect(visible(root)).toEqual(["welcome", "afterParty", "gallery"]);
    expect(root.querySelector(".after-party__jam")!.childNodes.length).toBeGreaterThan(0);

    root.replaceChildren();
    const api2 = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config: ap, api: api2, now: at("2028-08-19T10:00:00Z") });
    expect(visible(root)).toEqual(["welcome", "thanks", "gallery"]);
    expect(api2.getDay).not.toHaveBeenCalled();
  });

  it("po, strona ogólna: same podziękowania (domyślny tekst z copy)", async () => {
    const api = fakeApi(async () => anna);
    await startApp({ signal: teardown.signal, root, search: "", config: ap, api, now: at("2028-08-25T10:00:00Z") });
    expect(root.querySelector(".env-stage")).toBeNull();
    expect(visible(root)).toEqual(["welcome", "thanks"]);
    expect(text(root.querySelector("[data-section=thanks]"))).toContain(copy.page.thanks.text.slice(0, 30));
  });
});

describe("przystanki z serwera", () => {
  const open = async (inv: Invitation) => {
    const api = fakeApi(async () => inv);
    const done = startApp({ signal: teardown.signal, root, search: "?z=K7M2PQX", config, api, now });
    (await seal(root)).click();
    await done;
    await waitFor(() => root.querySelector("[data-section=rsvp] form"));
  };
  const busList = () => [...root.querySelectorAll("#autobus .garden-card__list:not(.garden-card__list--back) li")].map((li) => text(li));
  const options = () => {
    const yes = root.querySelector<HTMLInputElement>('input[name="bus"][value="yes"]')!;
    yes.checked = true;
    yes.dispatchEvent(new Event("change", { bubbles: true }));
    return [...root.querySelectorAll<HTMLOptionElement>('select[name="bus-stop"] option')].slice(1).map((o) => text(o));
  };
  const backList = () => [...root.querySelectorAll("#autobus .garden-card__list--back li")].map((li) => text(li));
  it("kursy z zaproszenia zastępują przystanki z configu (karta: dojazd i powrót, formularz)", async () => {
    await open({ ...anna, bus: true, transport: { courses: [
      { id: "d1", dir: "there", time: null, seats: null, free: null, placeName: null, stops: [{ id: "a", name: "Z serwera", time: "10:00" }] },
      { id: "r1", dir: "back", time: "01:00", seats: null, free: null, placeName: null, stops: [{ id: "b", name: "Kąty", time: null }, { id: "c", name: "Wrocław", time: null }] },
    ] } });
    expect(busList()).toEqual(["10:00 — Z serwera"]);
    expect(backList()).toEqual(["Kurs 01:00: Kąty, Wrocław"]);
    expect(options()).toEqual(["10:00 — Z serwera"]);
  });
  it("transport: null → przystanki z configu, bez powrotów", async () => {
    await open({ ...anna, bus: true, transport: null });
    expect(backList()).toEqual([]);
    expect(busList()).toEqual(["Wrocław, Dworzec Główny"]);
    expect(options()).toEqual(["Wrocław, Dworzec Główny"]);
  });
});
