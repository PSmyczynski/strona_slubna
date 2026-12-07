import { describe, expect, it, vi } from "vitest";
import { renderQrPanel } from "./qr";
import { t } from "../copy";

const base = { title: "Kochani", url: "http://localhost:5173/?z=K7M2PQX", svg: "<svg xmlns='http://www.w3.org/2000/svg'/>", onDownload: vi.fn() };

describe("renderQrPanel", () => {
  it("lokalny adres: pobieranie zablokowane i komunikat", () => {
    const el = renderQrPanel({ ...base, local: true });
    const btns = [...el.querySelectorAll<HTMLButtonElement>("button[data-dl]")];
    expect(btns).toHaveLength(2);
    expect(btns.every((b) => b.disabled)).toBe(true);
    expect(el.textContent).toContain(t.qr.localBlocked);
  });
  it("adres publiczny: pobieranie działa", () => {
    const onDownload = vi.fn();
    const el = renderQrPanel({ ...base, onDownload, local: false });
    const btns = [...el.querySelectorAll<HTMLButtonElement>("button[data-dl]")];
    expect(btns.every((b) => !b.disabled)).toBe(true);
    btns[0].click();
    expect(onDownload).toHaveBeenCalledWith("svg");
    expect(el.textContent).not.toContain(t.qr.localBlocked);
  });
  it("podgląd jako <img> z data URL", () => {
    const img = renderQrPanel({ ...base, local: false }).querySelector("img");
    expect(img?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });
});
