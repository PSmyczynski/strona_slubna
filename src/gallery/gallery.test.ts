import { describe, it, expect, beforeEach, vi } from "vitest";
import { mountGallery } from "./gallery";
import { galleryCopy } from "./copy";
import { resizeToJpeg, UnsupportedImageError } from "./resize";
import type { Api, Photo } from "../api/types";

// zmniejszanie zdjęć (canvas) nie działa w jsdom — tu sprawdzamy tylko przepływ galerii
vi.mock("./resize", async (orig) => {
  const real = await orig<typeof import("./resize")>();
  return { ...real, resizeToJpeg: vi.fn(async () => "QUJD") };
});

const photo = (id: string, author = "Ala"): Photo => ({
  id, thumbUrl: `t-${id}.jpg`, fullUrl: `f-${id}.jpg`, downloadUrl: `d-${id}.jpg`, author, createdAt: "2028-08-18T12:00:00Z",
});
const many = (n: number) => Array.from({ length: n }, (_, i) => photo(String(i + 1)));
const flush = () => new Promise((r) => setTimeout(r, 0));

function makeApi(photos: Photo[] = []): Api {
  return {
    getInvitation: vi.fn(),
    submitRsvp: vi.fn(),
    listPhotos: vi.fn(async () => photos),
    uploadPhoto: vi.fn(),
    deletePhoto: vi.fn(async () => {}),
  } as unknown as Api;
}

function choose(el: HTMLElement, files: File[]): void {
  const input = el.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { value: files, configurable: true });
  input.dispatchEvent(new Event("change"));
}

const key = (k: string, shiftKey = false) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true }));

describe("mountGallery", () => {
  let el: HTMLElement;
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    el = document.createElement("div");
    document.body.append(el);
    vi.mocked(resizeToJpeg).mockReset().mockResolvedValue("QUJD");
  });

  const items = () => el.querySelectorAll<HTMLButtonElement>(".gallery__item");
  const box = () => el.querySelector<HTMLElement>(".gallery__lightbox")!;
  const full = () => box().querySelector<HTMLImageElement>(".gallery__full")!;

  it("tryb event pokazuje pole podpisu, personal nie", async () => {
    mountGallery(el, { code: "WESELE28", mode: "event", api: makeApi(), authorName: null });
    expect(el.querySelector("input[type=text]")).not.toBeNull();
    expect(el.textContent).toContain("Podpisz się (opcjonalnie)");
    const el2 = document.createElement("div");
    mountGallery(el2, { code: "ABC2345", mode: "personal", api: makeApi(), authorName: "Kowalscy" });
    expect(el2.querySelector("input[type=text]")).toBeNull();
    await flush();
  });

  it("input plików: image/*, multiple; przycisk „Dodaj zdjęcia”", () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(), authorName: null });
    const input = el.querySelector<HTMLInputElement>("input[type=file]")!;
    expect(input.accept).toBe("image/*");
    expect(input.multiple).toBe(true);
    expect(el.textContent).toContain("Dodaj zdjęcia");
  });

  it("pusty stan, gdy brak zdjęć", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi([]), authorName: null });
    await flush();
    expect(el.textContent).toContain(galleryCopy.empty);
    expect(items()).toHaveLength(0);
  });

  it("siatka z miniaturami loading=lazy; kliknięcie otwiera lightbox, Escape zamyka i zwraca fokus", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi([photo("1"), photo("2", "")]), authorName: null });
    await flush();
    expect(items()).toHaveLength(2);
    expect(items()[0].querySelector("img")!.getAttribute("loading")).toBe("lazy");
    items()[0].focus();
    items()[0].click();
    expect(box().hidden).toBe(false);
    expect(full().getAttribute("src")).toBe("f-1.jpg");
    expect(box().getAttribute("role")).toBe("dialog");
    key("Escape");
    expect(box().hidden).toBe(true);
    expect(document.activeElement).toBe(items()[0]);
  });

  it("siatka: na start 4 ostatnio dodane zdjęcia, „Pokaż więcej” dokłada po 48", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(60)), authorName: null });
    await flush();
    // API zwraca listę od najnowszego — pierwsze cztery to ostatnio dodane
    expect(Array.from(items(), (b) => b.closest("li")!.dataset.id)).toEqual(["1", "2", "3", "4"]);
    const more = el.querySelector<HTMLButtonElement>(".gallery__more")!;
    expect(more.hidden).toBe(false);
    expect(more.textContent).toBe(galleryCopy.more(56));
    more.click();
    expect(items()).toHaveLength(52);
    expect(more.textContent).toBe(galleryCopy.more(8));
    more.click();
    expect(items()).toHaveLength(60);
    expect(more.hidden).toBe(true);
  });

  it("siatka: przy 4 lub mniej zdjęciach nie ma „Pokaż więcej”", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(4)), authorName: null });
    await flush();
    expect(items()).toHaveLength(4);
    expect(el.querySelector<HTMLButtonElement>(".gallery__more")!.hidden).toBe(true);
  });

  it("lightbox: przyciski i strzałki ←/→ przełączają zdjęcia, licznik „2 z 3”, na brzegach przyciski wyłączone", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(3)), authorName: null });
    await flush();
    items()[0].click();
    const prev = box().querySelector<HTMLButtonElement>(".gallery__prev")!;
    const next = box().querySelector<HTMLButtonElement>(".gallery__next")!;
    const count = box().querySelector<HTMLElement>(".gallery__count")!;
    expect(prev.disabled).toBe(true);
    expect(count.textContent).toBe(galleryCopy.counter(1, 3));
    next.click();
    expect(full().getAttribute("src")).toBe("f-2.jpg");
    expect(count.textContent).toBe(galleryCopy.counter(2, 3));
    key("ArrowRight");
    expect(full().getAttribute("src")).toBe("f-3.jpg");
    expect(next.disabled).toBe(true);
    key("ArrowRight"); // dalej nie ma
    expect(full().getAttribute("src")).toBe("f-3.jpg");
    key("ArrowLeft");
    expect(full().getAttribute("src")).toBe("f-2.jpg");
  });

  it("lightbox: przesunięcie palcem w lewo = następne, w prawo = poprzednie; krótki ruch nic nie robi", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(3)), authorName: null });
    await flush();
    items()[0].click();
    const swipe = (from: number, to: number) => {
      full().dispatchEvent(new MouseEvent("pointerdown", { clientX: from, clientY: 300, bubbles: true }));
      full().dispatchEvent(new MouseEvent("pointerup", { clientX: to, clientY: 305, bubbles: true }));
    };
    swipe(300, 120);
    expect(full().getAttribute("src")).toBe("f-2.jpg");
    swipe(100, 130);
    expect(full().getAttribute("src")).toBe("f-2.jpg");
    swipe(100, 300);
    expect(full().getAttribute("src")).toBe("f-1.jpg");
  });

  it("lightbox: „Pobierz” prowadzi do oryginału bieżącego zdjęcia", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(2)), authorName: null });
    await flush();
    items()[1].click();
    const dl = box().querySelector<HTMLAnchorElement>("a.gallery__dl")!;
    expect(dl.getAttribute("href")).toBe("d-2.jpg");
    expect(dl.textContent).toBe(galleryCopy.download);
    expect(dl.hasAttribute("download")).toBe(true);
  });

  it("lightbox: Tab i Shift+Tab krążą tylko po przyciskach okna", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(many(3)), authorName: null });
    await flush();
    items()[1].click(); // środkowe — oba przyciski strzałek aktywne
    const close = box().querySelector<HTMLButtonElement>(".gallery__close")!;
    const dl = box().querySelector<HTMLAnchorElement>(".gallery__dl")!;
    expect(document.activeElement).toBe(close);
    key("Tab", true);
    expect(document.activeElement).toBe(dl); // z pierwszego wstecz na ostatni
    key("Tab");
    expect(document.activeElement).toBe(close); // z ostatniego naprzód na pierwszy
  });

  it("własne zdjęcie (token w tej przeglądarce): „Usuń moje zdjęcie” z potwierdzeniem; cudze — bez przycisku", async () => {
    localStorage.setItem("np-my-photos", JSON.stringify({ "2": "tok-2" }));
    const api = makeApi(many(3));
    mountGallery(el, { code: "WESELE28", mode: "event", api, authorName: null });
    await flush();
    items()[0].click();
    const del = box().querySelector<HTMLButtonElement>(".gallery__del")!;
    expect(del.hidden).toBe(true);
    key("ArrowRight");
    expect(del.hidden).toBe(false);
    expect(del.textContent).toBe(galleryCopy.delete);
    del.click();
    expect(api.deletePhoto).not.toHaveBeenCalled();
    expect(del.textContent).toBe(galleryCopy.deleteConfirm);
    del.click();
    expect(api.deletePhoto).toHaveBeenCalledWith("WESELE28", "2", "tok-2");
    await flush();
    expect(box().hidden).toBe(true);
    expect([...items()].map((b) => b.querySelector("img")!.getAttribute("src"))).toEqual(["t-1.jpg", "t-3.jpg"]);
    expect(JSON.parse(localStorage.getItem("np-my-photos")!)).toEqual({});
    expect(el.querySelector(".gallery__status")!.textContent).toBe(galleryCopy.deleted);
  });

  it("nieudane usunięcie: komunikat w oknie, zdjęcie zostaje", async () => {
    localStorage.setItem("np-my-photos", JSON.stringify({ "1": "tok-1" }));
    const api = makeApi(many(2));
    (api.deletePhoto as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("x"));
    mountGallery(el, { code: "C", mode: "personal", api, authorName: null });
    await flush();
    items()[0].click();
    const del = box().querySelector<HTMLButtonElement>(".gallery__del")!;
    del.click();
    del.click();
    await flush();
    expect(box().hidden).toBe(false);
    expect(box().textContent).toContain(galleryCopy.deleteFailed);
    expect(items()).toHaveLength(2);
  });

  it("wysyłka: token usunięcia trafia do tej przeglądarki, nowe zdjęcie na początku siatki", async () => {
    const api = makeApi(many(1));
    (api.uploadPhoto as ReturnType<typeof vi.fn>).mockResolvedValue({ ...photo("nowe", "Ja"), deleteToken: "tok-nowe" });
    mountGallery(el, { code: "C", mode: "personal", api, authorName: "Kowalscy" });
    await flush();
    choose(el, [new File(["x"], "a.jpg", { type: "image/jpeg" })]);
    await flush();
    await flush();
    expect(JSON.parse(localStorage.getItem("np-my-photos")!)).toEqual({ nowe: "tok-nowe" });
    expect(items()[0].querySelector("img")!.getAttribute("src")).toBe("t-nowe.jpg");
    items()[0].click();
    expect(box().querySelector<HTMLButtonElement>(".gallery__del")!.hidden).toBe(false);
  });

  it("w trakcie wysyłki zamknięcie strony pyta o potwierdzenie; po wysyłce już nie", async () => {
    let done!: (p: Photo) => void;
    const api = makeApi();
    (api.uploadPhoto as ReturnType<typeof vi.fn>).mockReturnValue(new Promise<Photo>((r) => (done = r)));
    mountGallery(el, { code: "C", mode: "personal", api, authorName: null });
    await flush();
    choose(el, [new File(["x"], "a.jpg", { type: "image/jpeg" })]);
    await flush();
    const leave = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(leave()).toBe(true);
    done(photo("x"));
    await flush();
    await flush();
    expect(leave()).toBe(false);
  });

  it("HEIC, którego przeglądarka nie otworzy -> komunikat z podpowiedzią", async () => {
    vi.mocked(resizeToJpeg).mockRejectedValue(new UnsupportedImageError());
    mountGallery(el, { code: "C", mode: "personal", api: makeApi(), authorName: null });
    await flush();
    choose(el, [new File(["x"], "IMG_7.HEIC", { type: "" })]);
    await flush();
    await flush();
    const problem = el.querySelector(".gallery__problem")!.textContent!;
    expect(problem).toContain("IMG_7.HEIC");
    expect(problem).toContain(galleryCopy.heic);
  });

  it("błąd wczytania listy -> komunikat", async () => {
    const api = makeApi();
    (api.listPhotos as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("x"));
    mountGallery(el, { code: "C", mode: "personal", api, authorName: null });
    await flush();
    expect(el.textContent).toContain(galleryCopy.loadError);
  });

  it("podpis w event mode zapamiętywany w localStorage", () => {
    localStorage.setItem("np-photo-author", "Basia");
    mountGallery(el, { code: "WESELE28", mode: "event", api: makeApi(), authorName: null });
    const input = el.querySelector<HTMLInputElement>("input[type=text]")!;
    expect(input.value).toBe("Basia");
    input.value = "Celina";
    input.dispatchEvent(new Event("input"));
    expect(localStorage.getItem("np-photo-author")).toBe("Celina");
  });
});
