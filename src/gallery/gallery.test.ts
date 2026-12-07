import { describe, it, expect, beforeEach, vi } from "vitest";
import { mountGallery } from "./gallery";
import { galleryCopy } from "./copy";
import type { Api, Photo } from "../api/types";

const photo = (id: string, author = "Ala"): Photo => ({
  id, thumbUrl: `t-${id}.jpg`, fullUrl: `f-${id}.jpg`, author, createdAt: "2028-08-18T12:00:00Z",
});
const flush = () => new Promise((r) => setTimeout(r, 0));

function makeApi(photos: Photo[] = []): Api {
  return {
    getInvitation: vi.fn(),
    submitRsvp: vi.fn(),
    listPhotos: vi.fn(async () => photos),
    uploadPhoto: vi.fn(),
  } as unknown as Api;
}

describe("mountGallery", () => {
  let el: HTMLElement;
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    el = document.createElement("div");
    document.body.append(el);
  });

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
    expect(el.querySelectorAll(".gallery__item")).toHaveLength(0);
  });

  it("siatka z miniaturami loading=lazy; kliknięcie otwiera lightbox, Escape zamyka i zwraca fokus", async () => {
    mountGallery(el, { code: "C", mode: "personal", api: makeApi([photo("1"), photo("2", "")]), authorName: null });
    await flush();
    const items = el.querySelectorAll<HTMLButtonElement>(".gallery__item");
    expect(items).toHaveLength(2);
    expect(items[0].querySelector("img")!.getAttribute("loading")).toBe("lazy");
    items[0].focus();
    items[0].click();
    const box = el.querySelector<HTMLElement>(".gallery__lightbox")!;
    expect(box.hidden).toBe(false);
    expect(box.querySelector("img")!.getAttribute("src")).toBe("f-1.jpg");
    expect(box.getAttribute("role")).toBe("dialog");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(box.hidden).toBe(true);
    expect(document.activeElement).toBe(items[0]);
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
