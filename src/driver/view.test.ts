import { describe, it, expect, vi } from "vitest";
import { mountDriver } from "./main";
import { DriverError } from "./api";
import type { DriverApi, DriverEntry } from "./api";
import type { DriverConfig } from "./view";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 5; i++) await tick(); };
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

const place = (name: string, lat: number, lng: number, time: string | null = null) => ({ name, address: "adres", time, lat, lng });
const cfg: DriverConfig = {
  date: "2028-08-18",
  ceremony: place("Kościół św. Anny", 51.03, 16.77, "15:00"),
  reception: place("Sarah", 50.95, 16.94, "17:00"),
  bus: { info: "Kursy powrotne o 1:00 i o 4:00.", stops: [] },
};
const stop = (id: string, name: string, seats: number, who: { name: string; seats: number }[] = [], o: Partial<DriverEntry> = {}): DriverEntry =>
  ({ kind: "stop", id, name, time: null, lat: null, lng: null, seats, who, ...o });
const entries = (): DriverEntry[] => [
  stop("a", "Wrocław, Dworzec", 2, [{ name: "Kowalscy", seats: 2 }], { time: "14:00", lat: 51.1, lng: 17.03 }),
  stop("b", "Kąty, Rynek", 0),
  { kind: "unknown", id: null, name: "Rynek Kąty", time: null, lat: null, lng: null, seats: 1, who: [{ name: "Nowak", seats: 1 }] },
  { kind: "none", id: null, name: null, time: null, lat: null, lng: null, seats: 3, who: [{ name: "Zieliński", seats: 3 }] },
];
const api = (list: DriverApi["list"]): DriverApi & { list: ReturnType<typeof vi.fn> } => ({ list: vi.fn(list) });
async function mount(a: DriverApi, search = "?k=KLUCZ", c: DriverConfig = cfg) {
  const root = document.createElement("div");
  mountDriver(root, a, search, c);
  await flush();
  return root;
}
const navs = (root: Element) => [...root.querySelectorAll<HTMLAnchorElement>("a")].filter((x) => x.textContent === "Nawiguj");

describe("strona kierowcy", () => {
  it("bez klucza → komunikat, bez wywołania API", async () => {
    const a = api(async () => entries());
    const root = await mount(a, "");
    expect(text(root)).toBe("Brak klucza kierowcy");
    expect(a.list).not.toHaveBeenCalled();
  });

  it("zły klucz → „Nieprawidłowy link kierowcy”, żadnych nazwisk", async () => {
    const root = await mount(api(async () => { throw new DriverError("forbidden"); }));
    expect(text(root)).toBe("Nieprawidłowy link kierowcy");
  });

  it("przystanki z godziną, liczbą osób i nazwami; stary przystanek; bez przystanku; powroty", async () => {
    const root = await mount(api(async () => entries()));
    expect(text(root)).toContain("18.08.2028");
    const a = root.querySelector('[data-stop="a"]')!;
    expect(text(a)).toContain("14:00");
    expect(text(a)).toContain("2 os.");
    expect(text(a)).toContain("Kowalscy — 2");
    expect(text(root.querySelector("[data-unknown]"))).toContain("Stary przystanek „Rynek Kąty”");
    expect(text(root.querySelector("[data-none]"))).toContain("Bez przystanku: 3 os.");
    expect(text(root)).toContain("Kursy powrotne o 1:00 i o 4:00.");
  });

  it("„Nawiguj”: przystanek ze współrzędnymi, kościół i „Po ceremonii: kościół → sala”", async () => {
    const root = await mount(api(async () => entries()));
    const links = navs(root).map((x) => x.href);
    expect(links[0]).toBe("https://www.google.com/maps/dir/?api=1&destination=51.1%2C17.03");
    expect(links).toContain("https://www.google.com/maps/dir/?api=1&destination=51.03%2C16.77");
    expect(text(root.querySelector('[data-place="reception"]'))).toContain("Po ceremonii: kościół → sala");
    expect(links.at(-1)).toBe("https://www.google.com/maps/dir/?api=1&destination=50.95%2C16.94");
  });

  it("bez kościoła: trasa kończy się na sali, bez „Po ceremonii”", async () => {
    const root = await mount(api(async () => entries()), "?k=K", { ...cfg, ceremony: null });
    expect(root.querySelector('[data-place="ceremony"]')).toBeNull();
    expect(text(root)).not.toContain("Po ceremonii");
    expect(root.querySelector('[data-place="reception"]')).not.toBeNull();
  });

  it("„Cała trasa” przy 2 przystankach (cel = kościół), brak przy 5", async () => {
    const root = await mount(api(async () => entries()));
    const all = [...root.querySelectorAll<HTMLAnchorElement>("a")].find((x) => x.textContent === "Cała trasa w Google Maps")!;
    const u = new URL(all.href);
    expect(u.searchParams.get("origin")).toBe("51.1,17.03");
    expect(u.searchParams.get("waypoints")).toBe("Kąty, Rynek");
    expect(u.searchParams.get("destination")).toBe("51.03,16.77");
    const five = await mount(api(async () => ["a", "b", "c", "d", "e"].map((id) => stop(id, id.toUpperCase(), 1))));
    expect([...five.querySelectorAll("a")].some((x) => x.textContent === "Cała trasa w Google Maps")).toBe(false);
  });

  it("„Odśwież” wczytuje ponownie; błąd sieci zostawia listę i pokazuje „brak połączenia”", async () => {
    let fail = false;
    const a = api(async () => { if (fail) throw new DriverError("network"); return entries(); });
    const root = await mount(a);
    fail = true;
    [...root.querySelectorAll("button")].find((b) => b.textContent === "Odśwież")!.click();
    await flush();
    expect(a.list).toHaveBeenCalledTimes(2);
    expect(text(root)).toContain("brak połączenia");
    expect(root.querySelector('[data-stop="a"]')).not.toBeNull();
  });
});
