import { describe, expect, it, vi, beforeEach } from "vitest";
import { mountAdmin } from "./main";
import type { AdminApi, AdminInvitation } from "./types";
import { saveSession } from "./session";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 10; i++) await tick(); };
beforeEach(() => { window.scrollTo = vi.fn(); localStorage.clear(); document.body.innerHTML = ""; });

const inv: AdminInvitation = { code: "K7M2PQX", envelopeName: "Kochani Anna", slots: ["Anna", "", "", "", "", "", "", ""],
  plusOne: false, bus: false, lodging: false, notes: "", response: null, respondedAt: null };
async function boot(eventCode: string | null, hash: string) {
  saveSession("tok", Date.now() + 100000);
  location.hash = hash;
  const api = { list: vi.fn().mockResolvedValue({ invitations: [inv], eventCode, generatedAt: "2027-01-01T10:00:00Z" }) } as unknown as AdminApi;
  const root = document.createElement("div");
  document.body.append(root);
  mountAdmin(root, { api });
  await flush();
  return root;
}
const byText = (root: ParentNode, text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

describe("QR w panelu", () => {
  it("adres lokalny: ZIP wyłączony, QR na stoły zależy od eventCode, okno QR blokuje pobieranie", async () => {
    const root = await boot("EVENT123", "#goscie");
    expect(byText(root, "Pobierz wszystkie QR (ZIP)").disabled).toBe(true);
    expect(byText(root, "QR na stoły").disabled).toBe(false);
    byText(root, "QR").click();
    await flush();
    const dl = [...document.querySelectorAll<HTMLButtonElement>("button[data-dl]")];
    expect(dl).toHaveLength(2);
    expect(dl.every((b) => b.disabled)).toBe(true);
    expect(document.querySelector(".adm-modal")?.textContent).toContain("Ustaw adres strony (siteUrl)");
    expect(document.querySelector(".adm-qr__url")?.textContent).toMatch(/\/\?z=K7M2PQX$/);
  });
  it("eventCode odrzucany przez stronę (za krótki): ostrzeżenie i zablokowane pobieranie", async () => {
    const root = await boot("ABC", "#goscie");
    byText(root, "QR na stoły").click();
    await flush();
    expect(document.querySelector(".adm-modal")?.textContent).toContain("Kod wydarzenia (EVENT_CODE)");
    const dl = [...document.querySelectorAll<HTMLButtonElement>("button[data-dl]")];
    expect(dl.every((b) => b.disabled)).toBe(true);
  });
  it("bez eventCode QR na stoły wyłączony", async () => {
    const root = await boot(null, "#goscie");
    expect(byText(root, "QR na stoły").disabled).toBe(true);
  });
  it("widok Raport", async () => {
    const root = await boot(null, "#raport");
    expect(root.querySelector("h1")?.textContent).toContain("18.08.2028");
    expect(byText(root, "Drukuj / Zapisz jako PDF")).toBeDefined();
  });
});
