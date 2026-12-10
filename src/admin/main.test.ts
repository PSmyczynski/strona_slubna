import { describe, it, expect, vi, beforeEach } from "vitest";
import { mountAdmin, mountAdminUnavailable } from "./main";
import { t } from "./copy";
import { AdminError } from "./api";
import type { AdminApi } from "./api";
import { saveSession, loadSession } from "./session";

const tick = () => new Promise((r) => setTimeout(r, 0));
beforeEach(() => { window.scrollTo = vi.fn(); localStorage.clear(); document.body.innerHTML = ""; location.hash = ""; });

describe("mountAdmin", () => {
  it("unauthorized z list -> sesja wyczyszczona, widoczne logowanie, brak danych", async () => {
    saveSession("stary", Date.now() + 100000);
    const api = { list: vi.fn().mockRejectedValue(new AdminError("unauthorized")) } as unknown as AdminApi;
    const root = document.createElement("div");
    document.body.append(root);
    mountAdmin(root, { api });
    await tick(); await tick();
    expect(api.list).toHaveBeenCalledWith("stary");
    expect(loadSession(Date.now())).toBeNull();
    expect(root.querySelector("input[type=password]")).not.toBeNull();
    expect(root.querySelector(".adm-tile")).toBeNull();
  });
  it("bez sesji pokazuje logowanie bez wywołań API", () => {
    const api = { list: vi.fn() } as unknown as AdminApi;
    const root = document.createElement("div");
    mountAdmin(root, { api });
    expect(api.list).not.toHaveBeenCalled();
    expect(root.querySelector("input[autocomplete=current-password]")).not.toBeNull();
  });
});

// ---- sesja, okna, zapis lokalny ----
import type { AdminInvitation } from "./types";

const flush = async () => { for (let i = 0; i < 6; i++) await tick(); };
const mkInv = (code: string, name: string): AdminInvitation => ({
  code, envelopeName: name, slots: [name.split(" ")[0], "", "", "", "", "", "", ""],
  plusOne: false, bus: false, lodging: false, notes: "", response: null, respondedAt: null });
const data = (...i: AdminInvitation[]) => ({ invitations: i, eventCode: null, generatedAt: "2027-01-01T00:00:00Z" });
const btn = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

async function boot(api: Partial<AdminApi>, hash = "#goscie") {
  saveSession("tok", Date.now() + 100000);
  location.hash = hash;
  const root = document.createElement("div");
  document.body.append(root);
  mountAdmin(root, { api: api as AdminApi });
  await flush();
  return root;
}

describe("sesja i okna", () => {
  it("unauthorized z save zamyka formularz, pokazuje logowanie i nie zostawia danych gości", async () => {
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"))),
      save: vi.fn().mockRejectedValue(new AdminError("unauthorized")) };
    const root = await boot(api);
    btn(root, "Edytuj").click();
    expect(document.querySelector(".adm-modal")).not.toBeNull();
    document.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await flush();
    expect(document.querySelector(".adm-modal")).toBeNull();
    expect(root.querySelector("input[type=password]")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Zofia");
    expect(loadSession(Date.now())).toBeNull();
  });
  it("historia, która wraca po wylogowaniu, nie otwiera okna", async () => {
    let resolve!: (v: never[]) => void;
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"))),
      history: vi.fn(() => new Promise<never[]>((r) => { resolve = r; })) };
    const root = await boot(api);
    btn(root, "Historia").click();
    btn(root, "Wyloguj").click();
    resolve([]);
    await flush();
    expect(document.querySelector(".adm-modal")).toBeNull();
    expect(document.body.textContent).not.toContain("Zofia");
  });
  it("wylogowanie przy otwartym oknie zamyka je", async () => {
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"))) };
    const root = await boot(api);
    btn(root, "Edytuj").click();
    btn(root, "Wyloguj").click();
    expect(document.querySelector(".adm-modal")).toBeNull();
  });
  it("tło okna formularza go nie zamyka", async () => {
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"))) };
    const root = await boot(api);
    btn(root, "Edytuj").click();
    const o = document.querySelector<HTMLElement>(".adm-modal")!;
    o.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.querySelector(".adm-modal")).not.toBeNull();
  });
});

describe("zapis i usuwanie bez duplikatów", () => {
  it("udany zapis + nieudane odświeżenie: lokalnie nowy wiersz, toast, baner z ponowieniem", async () => {
    const saved = mkInv("NEW2222", "Nowi Goście");
    const list = vi.fn().mockResolvedValueOnce(data(mkInv("AAAAAAA", "Zofia Tajna")))
      .mockRejectedValueOnce(new AdminError("network"))
      .mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"), saved));
    const api = { list, save: vi.fn().mockResolvedValue(saved) };
    const root = await boot(api);
    btn(root, "+ Dodaj").click();
    (document.querySelector("[name=envelopeName]") as HTMLInputElement).value = "Nowi Goście";
    (document.querySelector("[name=slot0]") as HTMLInputElement).value = "Nowi";
    document.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await flush();
    expect(document.querySelector(".adm-modal")).toBeNull();
    expect(root.querySelector(".adm-toast")!.textContent).toBe("Zapisano");
    expect(root.textContent).toContain("Nowi Goście");
    const banner = root.querySelector<HTMLElement>(".adm-banner")!;
    expect(banner.hidden).toBe(false);
    expect(banner.textContent).toContain("Nie udało się odświeżyć listy");
    btn(root, "Odśwież").click();
    await flush();
    expect(banner.hidden).toBe(true);
    expect(root.querySelectorAll(".adm-guest")).toHaveLength(2);
  });
  it("udane usunięcie + nieudane odświeżenie: wiersz znika lokalnie, baner", async () => {
    const list = vi.fn().mockResolvedValueOnce(data(mkInv("AAAAAAA", "Zofia Tajna"), mkInv("BBBBBBB", "Jan Drugi")))
      .mockRejectedValue(new AdminError("server", "HTTP 502"));
    const api = { list, remove: vi.fn().mockResolvedValue(undefined) };
    const root = await boot(api);
    btn(root, "Usuń").click(); // otwiera potwierdzenie pierwszego wiersza
    await flush();
    document.querySelector<HTMLButtonElement>(".adm-confirm .adm-btn--danger")!.click();
    await flush();
    expect(api.remove).toHaveBeenCalledWith("tok", "AAAAAAA");
    expect(root.querySelectorAll(".adm-guest")).toHaveLength(1);
    expect(root.textContent).not.toContain("Zofia");
    expect(root.querySelector<HTMLElement>(".adm-banner")!.hidden).toBe(false);
    expect(root.textContent).not.toMatch(/HTTP 502/);
  });
  it("podwójne usunięcie tego samego kodu wysyła jedno żądanie", async () => {
    let done!: () => void;
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Zofia Tajna"))),
      remove: vi.fn(() => new Promise<void>((r) => { done = r; })) };
    const root = await boot(api);
    const del = btn(root, "Usuń");
    del.click();
    await flush();
    document.querySelector<HTMLButtonElement>(".adm-confirm .adm-btn--danger")!.click();
    await flush();
    expect(btn(root, "Usuń").disabled).toBe(true);
    btn(root, "Usuń").click();
    await flush();
    expect(document.querySelector(".adm-confirm")).toBeNull();
    expect(api.remove).toHaveBeenCalledTimes(1);
    done();
  });
});

describe("logowanie", () => {
  it("wysyła hasło dokładnie jak wpisane (spacje zachowane)", async () => {
    const api = { login: vi.fn().mockResolvedValue({ token: "t", expiresAt: Date.now() + 1e5 }), list: vi.fn().mockResolvedValue(data()) };
    const root = document.createElement("div");
    mountAdmin(root, { api: api as unknown as AdminApi });
    (root.querySelector("input[type=password]") as HTMLInputElement).value = "  haslo z spacjami  ";
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await flush();
    expect(api.login).toHaveBeenCalledWith("  haslo z spacjami  ");
  });
  it("błąd server przy logowaniu -> „Spróbuj ponownie za chwilę”", async () => {
    const api = { login: vi.fn().mockRejectedValue(new AdminError("server", "HTTP 500")) };
    const root = document.createElement("div");
    mountAdmin(root, { api: api as unknown as AdminApi });
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await flush();
    expect(root.querySelector("[role=alert]")!.textContent).toBe("Spróbuj ponownie za chwilę");
  });
});

describe("mountAdminUnavailable", () => {
  it("zamiast logowania pokazuje komunikat o braku apiUrl", () => {
    const root = document.createElement("div");
    mountAdminUnavailable(root);
    expect(root.querySelector("input")).toBeNull();
    expect(root.textContent).toBe(t.notConnected);
    expect(root.querySelector("[role=alert]")).not.toBeNull();
  });
});

describe("plan sali i ustawienia", () => {
  const hallDoc = { version: 1, assignments: {}, hall: { imageId: null, aspect: 1.5,
    tables: [{ id: "t1", label: "1", shape: "round" as const, x: 0.5, y: 0.5, size: 0.14, rotated: false, seats: 8 }] } };
  it("#plan: wczytuje plan; niezapisana zmiana przeżywa przełączenie zakładek i odświeżenie listy", async () => {
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Anna"))), hallGet: vi.fn().mockResolvedValue(hallDoc) };
    const root = await boot(api, "#plan");
    expect(root.querySelector('[aria-current="page"]')!.textContent).toBe("Plan sali");
    expect(root.textContent).toContain("Bez miejsca: 1");
    btn(root, "+ Stół okrągły").click();
    location.hash = "#goscie";
    await flush();
    location.hash = "#plan";
    await flush();
    expect(api.hallGet).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll("svg [data-table]")).toHaveLength(2);
  });
  it("#ustawienia: link DJ-a z kluczem", async () => {
    const api = { list: vi.fn().mockResolvedValue(data()), settingsGet: vi.fn().mockResolvedValue({ jamUrl: null, djKey: "DJKEY2345678", weddingDateSet: true }) };
    const root = await boot(api, "#ustawienia");
    expect(root.textContent).toContain("/dj/?k=DJKEY2345678");
  });
  it("#planer: zakładka w nawigacji, wczytuje planer z tokenem i liczy gości z listy", async () => {
    const doc = { version: 1, budget: null, tasks: [], items: [{ id: "i1", category: "Przyjęcie", name: "Sala", vendor: "", note: "",
      pricing: "perGuest", amount: 38000, payments: [] }] };
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Anna"))), plannerGet: vi.fn().mockResolvedValue(doc) };
    const root = await boot(api, "#planer");
    expect([...root.querySelectorAll(".adm-tab")].map((a) => a.textContent)).toContain("Planer");
    expect(api.plannerGet).toHaveBeenCalledWith("tok");
    expect(root.querySelector('[data-tile="guests"] .adm-tile__value')!.textContent).toBe("1");
  });
  it("#transport: zakładka między „Plan sali” a „Planer”, wczytuje transport z tokenem", async () => {
    const api = { list: vi.fn().mockResolvedValue(data(mkInv("AAAAAAA", "Anna"))),
      transportGet: vi.fn().mockResolvedValue({ doc: { version: 1, courses: [{ id: "d1", dir: "there", time: null, seats: null, place: null,
        stops: [{ id: "a", name: "Dworzec", time: null, lat: null, lng: null }] }] }, driverKey: null }) };
    const root = await boot(api, "#transport");
    const tabs = [...root.querySelectorAll(".adm-tab")].map((x) => x.textContent);
    expect(tabs.indexOf("Transport")).toBe(tabs.indexOf("Plan sali") + 1);
    expect(tabs.indexOf("Planer")).toBe(tabs.indexOf("Transport") + 1);
    expect(api.transportGet).toHaveBeenCalledWith("tok");
    expect(root.querySelector('[data-stop="a"]')).not.toBeNull();
  });
});
