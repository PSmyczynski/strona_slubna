import { describe, it, expect, vi, afterEach } from "vitest";
import { renderSongs } from "./view";
import { mountDj } from "./main";
import { DjError } from "./api";
import type { DjApi, DjSong } from "./api";

const song = (id: string, createdAt: string, played = false): DjSong => ({ id, song: `Utwór ${id}`, from: "Ania", createdAt, played });
const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 5; i++) await tick(); };

describe("renderSongs", () => {
  it("od najnowszych, zagrane na dole z klasą is-played", () => {
    const root = document.createElement("div");
    renderSongs(root, [
      song("a", "2027-08-18T18:00:00Z"),
      song("b", "2027-08-18T20:00:00Z", true),
      song("c", "2027-08-18T19:00:00Z"),
      song("d", "2027-08-18T21:00:00Z"),
    ], () => {});
    const items = [...root.querySelectorAll("li")];
    expect(items.map((li) => li.dataset.id)).toEqual(["d", "c", "a", "b"]);
    expect(items.map((li) => li.classList.contains("is-played"))).toEqual([false, false, false, true]);
    expect(items[0].textContent).toContain("Utwór d");
    expect(items[0].textContent).toContain("Ania");
  });

  it("„Zagrane” woła onMark(id, true), „Cofnij” onMark(id, false)", () => {
    const root = document.createElement("div");
    const onMark = vi.fn();
    renderSongs(root, [song("a", "2027-08-18T18:00:00Z"), song("b", "2027-08-18T19:00:00Z", true)], onMark);
    const [play, undo] = [...root.querySelectorAll("button")];
    expect(play.textContent).toBe("Zagrane");
    expect(undo.textContent).toBe("Cofnij");
    play.click();
    undo.click();
    expect(onMark.mock.calls).toEqual([["a", true], ["b", false]]);
  });

  it("pusta lista → komunikat", () => {
    const root = document.createElement("div");
    renderSongs(root, [], () => {});
    expect(root.textContent).toContain("Na razie brak próśb");
  });

  it("tekst gościa jako tekst, nie HTML", () => {
    const root = document.createElement("div");
    renderSongs(root, [{ ...song("x", "2027-08-18T18:00:00Z"), song: "<img src=x onerror=alert(1)>" }], () => {});
    expect(root.querySelector("img")).toBeNull();
  });
});

describe("mountDj", () => {
  afterEach(() => vi.useRealTimers());

  it("brak k w adresie → „Brak klucza DJ-a”, bez wywołań API", () => {
    const api = { list: vi.fn(), mark: vi.fn() } as unknown as DjApi;
    const root = document.createElement("div");
    mountDj(root, api, "");
    expect(root.textContent).toContain("Brak klucza DJ-a");
    expect(api.list).not.toHaveBeenCalled();
  });

  it("forbidden → „Nieprawidłowy link DJ-a”", async () => {
    const api = { list: vi.fn().mockRejectedValue(new DjError("forbidden")), mark: vi.fn() } as unknown as DjApi;
    const root = document.createElement("div");
    mountDj(root, api, "?k=ABCDEFGHJKLM");
    await flush();
    expect(api.list).toHaveBeenCalledWith("ABCDEFGHJKLM");
    expect(root.textContent).toContain("Nieprawidłowy link DJ-a");
  });

  it("błąd sieci → zostaje ostatnia lista + „brak połączenia”; odświeża co 20 s", async () => {
    vi.useFakeTimers();
    const list = vi.fn()
      .mockResolvedValueOnce([song("a", "2027-08-18T18:00:00Z")])
      .mockRejectedValueOnce(new DjError("network"))
      .mockResolvedValueOnce([song("a", "2027-08-18T18:00:00Z"), song("b", "2027-08-18T19:00:00Z")]);
    const root = document.createElement("div");
    mountDj(root, { list, mark: vi.fn() }, "?k=KEY");
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelectorAll("li")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(list).toHaveBeenCalledTimes(2);
    expect(root.querySelectorAll("li")).toHaveLength(1);
    expect(root.textContent).toContain("brak połączenia");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(root.querySelectorAll("li")).toHaveLength(2);
    expect(root.textContent).not.toContain("brak połączenia");
  });

  it("karta ukryta → bez odświeżania", async () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const list = vi.fn().mockResolvedValue([]);
    mountDj(document.createElement("div"), { list, mark: vi.fn() }, "?k=KEY");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(1);
    hidden.mockRestore();
  });

  it("klik „Zagrane” → mark(key, id, true) i zagrana zjeżdża na dół", async () => {
    const list = vi.fn().mockResolvedValue([song("a", "2027-08-18T18:00:00Z"), song("b", "2027-08-18T19:00:00Z")]);
    const mark = vi.fn().mockResolvedValue(undefined);
    const root = document.createElement("div");
    mountDj(root, { list, mark }, "?k=KEY");
    await flush();
    root.querySelector<HTMLButtonElement>("li[data-id=b] button")!.click();
    expect(mark).toHaveBeenCalledWith("KEY", "b", true);
    const last = [...root.querySelectorAll("li")].at(-1)!;
    expect(last.dataset.id).toBe("b");
    expect(last.classList.contains("is-played")).toBe(true);
  });
});
