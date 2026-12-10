import { describe, it, expect, vi } from "vitest";
import { isJamUrl, renderSettings } from "./settings";
import { AdminError } from "../types";
import type { AdminSettings } from "../types";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 5; i++) await tick(); };
const S: AdminSettings = { jamUrl: null, djKey: "DJ23456789AB", weddingDateSet: true };

describe("isJamUrl (jak serwer)", () => {
  it("tylko https na open.spotify.com lub spotify.link", () => {
    expect(isJamUrl("https://open.spotify.com/socialsession/abc")).toBe(true);
    expect(isJamUrl("https://spotify.link/xyz")).toBe(true);
    expect(isJamUrl("http://open.spotify.com/x")).toBe(false);
    expect(isJamUrl("https://open.spotify.com.evil.pl/x")).toBe(false);
    expect(isJamUrl("https://evil.pl/?open.spotify.com")).toBe(false);
    expect(isJamUrl("javascript:alert(1)")).toBe(false);
    expect(isJamUrl("open.spotify.com/x")).toBe(false);
  });
});

describe("renderSettings", () => {
  const mk = (over: Partial<AdminSettings> = {}, save = vi.fn()) => {
    const o = { load: vi.fn().mockResolvedValue({ ...S, ...over }), save, base: "https://x.pl", onCopy: vi.fn(), onQr: vi.fn(), notify: vi.fn() };
    return { o, el: renderSettings(o) };
  };
  it("link DJ-a z kluczem: kopiuj i QR; bez ostrzeżenia o dacie", async () => {
    const { o, el } = mk();
    await flush();
    expect(el.textContent).toContain("https://x.pl/dj/?k=DJ23456789AB");
    expect(el.querySelector("[data-nodate]")).toBeNull();
    el.querySelector<HTMLButtonElement>("[data-act=copy]")!.click();
    el.querySelector<HTMLButtonElement>("[data-act=qr]")!.click();
    expect(o.onCopy).toHaveBeenCalledWith("https://x.pl/dj/?k=DJ23456789AB");
    expect(o.onQr).toHaveBeenCalledWith("https://x.pl/dj/?k=DJ23456789AB");
  });
  it("ostrzeżenie, gdy brak daty wesela", async () => {
    const { el } = mk({ weddingDateSet: false });
    await flush();
    expect(el.querySelector("[data-nodate]")).not.toBeNull();
  });
  it("zły link Jam blokuje zapis; puste pole zapisuje null; dobry — przycięty", async () => {
    const save = vi.fn().mockImplementation(async (s) => ({ ...S, jamUrl: s.jamUrl }));
    const { o, el } = mk({ jamUrl: "https://spotify.link/a" }, save);
    await flush();
    const input = el.querySelector<HTMLInputElement>("input")!;
    expect(input.value).toBe("https://spotify.link/a");
    const submit = () => el.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    input.value = "https://example.com/x";
    submit();
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector("[role=alert]")!.textContent).toMatch(/open\.spotify\.com/);
    input.value = "  ";
    submit();
    await flush();
    expect(save).toHaveBeenLastCalledWith({ jamUrl: null });
    input.value = " https://open.spotify.com/socialsession/q ";
    submit();
    await flush();
    expect(save).toHaveBeenLastCalledWith({ jamUrl: "https://open.spotify.com/socialsession/q" });
    expect(o.notify).toHaveBeenCalledWith("Zapisano ustawienia");
  });
  it("błąd wczytania: komunikat i ponowienie", async () => {
    const o = { load: vi.fn().mockRejectedValueOnce(new AdminError("network")).mockResolvedValue(S), save: vi.fn(), base: "https://x.pl",
      onCopy: vi.fn(), onQr: vi.fn(), notify: vi.fn() };
    const el = renderSettings(o);
    await flush();
    expect(el.querySelector("[role=alert]")!.textContent).toMatch(/połączenia/);
    el.querySelector<HTMLButtonElement>("button")!.click();
    await flush();
    expect(el.textContent).toContain("/dj/?k=");
  });
});
