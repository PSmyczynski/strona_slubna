import { describe, it, expect, vi } from "vitest";
import { mountDriver } from "./main";
import { DriverError } from "./api";
import type { DriverApi, DriverCourse, DriverEntry } from "./api";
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
type Info = NonNullable<DriverCourse["course"]>;
const course = (id: string, dir: Info["dir"], time: string | null, p: Info["place"] = null): Info => ({ id, dir, time, seats: 50, place: p });
const courses = (): DriverCourse[] => [
  { course: course("d1", "there", "13:30"), entries: entries() },
  { course: course("r1", "back", "01:00"), entries: [stop("rk", "Kąty", 2, [{ name: "Kowalscy", seats: 2 }], { lat: 51.05, lng: 16.77 })] },
  { course: course("r2", "back", "04:00", { name: "Hotel Pod Lipą", lat: 50.9, lng: 16.9 }), entries: [stop("rw", "Wrocław", 1)] },
  { course: null, entries: [{ kind: "unknown", id: null, name: "Kurs 02:00 · Las", time: null, lat: null, lng: null, seats: 2, who: [{ name: "Lis", seats: 2 }] }] },
];
const api = (list: DriverApi["list"]): DriverApi & { list: ReturnType<typeof vi.fn> } => ({ list: vi.fn(list) });
async function mount(a: DriverApi, search = "?k=KLUCZ", c: DriverConfig = cfg) {
  const root = document.createElement("div");
  mountDriver(root, a, search, c);
  await flush();
  return root;
}
const navs = (root: Element) => [...root.querySelectorAll<HTMLAnchorElement>("a")].filter((x) => x.textContent === "Nawiguj");
const route = (sec: Element) => [...sec.querySelectorAll<HTMLAnchorElement>("a")].find((x) => x.textContent === "Cała trasa w Google Maps");
const sec = (root: Element, id: string) => root.querySelector(`[data-course="${id}"]`)!;

describe("strona kierowcy", () => {
  it("bez klucza → komunikat, bez wywołania API", async () => {
    const a = api(async () => courses());
    const root = await mount(a, "");
    expect(text(root)).toBe("Brak klucza kierowcy");
    expect(a.list).not.toHaveBeenCalled();
  });

  it("zły klucz → „Nieprawidłowy link kierowcy”, żadnych nazwisk", async () => {
    const root = await mount(api(async () => { throw new DriverError("forbidden"); }));
    expect(text(root)).toBe("Nieprawidłowy link kierowcy");
  });

  it("sekcja na kurs: nagłówki dojazdu i powrotu, „spoza listy” na końcu, potem bus.info", async () => {
    const root = await mount(api(async () => courses()));
    expect(text(root)).toContain("18.08.2028");
    const secs = [...root.querySelectorAll("[data-course]")];
    expect(secs.map((x) => x.getAttribute("data-course"))).toEqual(["d1", "r1", "r2", ""]);
    expect(text(secs[0].querySelector("h2"))).toBe("Dojazd · 13:30 → Kościół św. Anny");
    expect(text(secs[1].querySelector("h2"))).toBe("Powrót · 01:00 z Sarah");
    expect(text(secs[2].querySelector("h2"))).toBe("Powrót · 04:00 z Hotel Pod Lipą");
    expect(text(secs[3].querySelector("h2"))).toBe("Spoza listy kursów");
    expect(text(secs[3])).toContain("Kurs 02:00 · Las");
    expect(text(secs[3])).toContain("Lis — 2");
    expect(text(root.querySelector(".drv-info"))).toContain("Kursy powrotne o 1:00 i o 4:00.");
    expect(secs[3].compareDocumentPosition(root.querySelector(".drv-info")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("dojazd: przystanki „wsiada” z nazwami, stary przystanek, bez przystanku, cel i „Po ceremonii”", async () => {
    const root = await mount(api(async () => courses()));
    const d1 = sec(root, "d1");
    const a = d1.querySelector('[data-stop="a"]')!;
    expect(text(a)).toContain("14:00");
    expect(text(a)).toContain("wsiada 2 os.");
    expect(text(a)).toContain("Kowalscy — 2");
    expect(text(d1.querySelector("[data-unknown]"))).toContain("Stary przystanek „Rynek Kąty”");
    expect(text(d1.querySelector("[data-none]"))).toContain("Bez przystanku: 3 os.");
    expect(text(d1.querySelector('[data-place="end"]'))).toContain("Kościół św. Anny");
    expect(text(d1.querySelector('[data-place="reception"]'))).toContain("Po ceremonii: kościół → sala");
  });

  it("powrót: start na początku, przystanki „wysiada”; własne miejsce kursu zamiast sali", async () => {
    const root = await mount(api(async () => courses()));
    const r1 = sec(root, "r1");
    const rows = [...r1.querySelectorAll("li")];
    expect(rows[0].getAttribute("data-place")).toBe("start");
    expect(text(rows[1])).toContain("wysiada 2 os.");
    expect(r1.querySelector('[data-place="reception"]')).toBeNull();
    expect(navs(sec(root, "r2"))[0].href).toBe("https://www.google.com/maps/dir/?api=1&destination=50.9%2C16.9");
  });

  it("„Nawiguj”: przystanek ze współrzędnymi, cel dojazdu, sala po ceremonii", async () => {
    const root = await mount(api(async () => courses()));
    const links = navs(sec(root, "d1")).map((x) => x.href);
    expect(links[0]).toBe("https://www.google.com/maps/dir/?api=1&destination=51.1%2C17.03");
    expect(links).toContain("https://www.google.com/maps/dir/?api=1&destination=51.03%2C16.77");
    expect(links.at(-1)).toBe("https://www.google.com/maps/dir/?api=1&destination=50.95%2C16.94");
  });

  it("bez kościoła: dojazd kończy się na sali, bez „Po ceremonii”", async () => {
    const root = await mount(api(async () => courses()), "?k=K", { ...cfg, ceremony: null });
    expect(text(sec(root, "d1").querySelector("h2"))).toBe("Dojazd · 13:30 → Sarah");
    expect(text(root)).not.toContain("Po ceremonii");
  });

  it("„Cała trasa” per kurs: dojazd = przystanki → cel, powrót = start → przystanki; brak przy > 3 pośrednich", async () => {
    const root = await mount(api(async () => courses()));
    const d = new URL(route(sec(root, "d1"))!.href);
    expect(d.searchParams.get("origin")).toBe("51.1,17.03");
    expect(d.searchParams.get("waypoints")).toBe("Kąty, Rynek");
    expect(d.searchParams.get("destination")).toBe("51.03,16.77");
    const r = new URL(route(sec(root, "r1"))!.href);
    expect(r.searchParams.get("origin")).toBe("50.95,16.94");
    expect(r.searchParams.get("destination")).toBe("51.05,16.77");
    const many: DriverCourse[] = [{ course: course("d", "there", null), entries: ["a", "b", "c", "d", "e"].map((id) => stop(id, id.toUpperCase(), 1)) }];
    const five = await mount(api(async () => many));
    expect(route(five)).toBeUndefined();
  });

  it("brak kursów → komunikat zamiast pustej strony", async () => {
    const root = await mount(api(async () => []));
    expect(text(root)).toContain("Brak kursów");
  });

  it("„Odśwież” wczytuje ponownie; błąd sieci zostawia listę i pokazuje „brak połączenia”", async () => {
    let fail = false;
    const a = api(async () => { if (fail) throw new DriverError("network"); return courses(); });
    const root = await mount(a);
    fail = true;
    [...root.querySelectorAll("button")].find((b) => b.textContent === "Odśwież")!.click();
    await flush();
    expect(a.list).toHaveBeenCalledTimes(2);
    expect(text(root)).toContain("brak połączenia");
    expect(root.querySelector('[data-stop="a"]')).not.toBeNull();
  });
});
