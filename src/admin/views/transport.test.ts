import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { createTransportView } from "./transport";
import { AdminError } from "../types";
import type { AdminInvitation, Course, TransportDoc, TransportStop } from "../types";
import type { BusChoice } from "../../lib/courses";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 8; i++) await tick(); };
beforeEach(() => { document.body.innerHTML = ""; });

const stop = (id: string, name: string, o: Partial<TransportStop> = {}): TransportStop => ({ id, name, time: null, lat: null, lng: null, ...o });
const course = (o: Partial<Course> & Pick<Course, "id" | "dir">): Course => ({ time: null, seats: null, place: null, stops: [], ...o });
const rider = (envelopeName: string, bus: BusChoice | null, busBack?: BusChoice | null): AdminInvitation => ({
  code: envelopeName.slice(0, 7).toUpperCase(), envelopeName, slots: ["A", "", "", "", "", "", "", ""], plusOne: false, bus: true, lodging: false,
  notes: "", respondedAt: null,
  response: { attendance: { p1: true }, companion: null, bus, ...(busBack !== undefined ? { busBack } : {}), lodging: null, notes: "" },
});
const doc = (): TransportDoc => ({ version: 2, courses: [
  course({ id: "d1", dir: "there", time: "13:30", seats: 6, stops: [stop("a", "Wrocław", { time: "14:00" }), stop("b", "Kąty")] }),
  course({ id: "r1", dir: "back", time: "01:00", seats: 3, stops: [stop("rk", "Kąty")] }),
  course({ id: "r2", dir: "back", time: "04:00", stops: [stop("rw", "Wrocław")] }),
] });
const riders = () => [
  rider("Kowalscy", { wanted: true, seats: 2, course: "d1", stop: "a" }, { wanted: true, seats: 2, course: "r1", stop: "rk" }),
  rider("Nowak", { wanted: true, seats: 1, course: "d1", stop: "zniknal", label: "13:00 · Stary" }, { wanted: false, seats: 0, course: null, stop: null }),
  rider("Zieliński", { wanted: true, seats: 3, stop: null }),
  rider("Lis", { wanted: true, seats: 2, course: "usuniety", stop: "x", label: "Kurs 02:00 · Las" }, { wanted: false, seats: 0, course: null, stop: null }),
];
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

async function mount(over: Record<string, Mock> = {}, d: TransportDoc = doc(), key: string | null = null, invs = riders()) {
  const o = Object.assign({
    load: vi.fn().mockResolvedValue({ doc: d, driverKey: key }),
    save: vi.fn().mockImplementation(async (x: TransportDoc) => ({ ...structuredClone(x), version: x.version + 1 })),
    move: vi.fn().mockResolvedValue(undefined),
    reload: vi.fn().mockResolvedValue(undefined),
    newKey: vi.fn().mockResolvedValue("NOWYKLUCZ234"),
    onCopy: vi.fn(),
    notify: vi.fn(),
  }, over);
  const v = createTransportView({ ...o, starterNames: ["Dworzec", "Rynek"], destination: "Kościół św. Anny", receptionName: "Sala Sarah",
    base: "https://wesele.example" });
  document.body.append(v.el);
  v.update(invs);
  await flush();
  return { o, v, el: v.el };
}
const btn = (root: ParentNode, label: string) =>
  [...root.querySelectorAll("button")].find((b) => (b.textContent?.trim() ?? "").startsWith(label) || b.getAttribute("aria-label")?.startsWith(label)) as HTMLButtonElement;
const modals = () => [...document.querySelectorAll(".adm-modal")] as HTMLElement[];
const modal = () => modals().at(-1) ?? null;
const fill = (id: string, value: string) => {
  const i = document.getElementById(id) as HTMLInputElement;
  i.value = value;
  i.dispatchEvent(new Event("input"));
  i.dispatchEvent(new Event("change"));
};
const submit = () => (modal()!.querySelector("form") as HTMLFormElement).requestSubmit();
const saved = (o: { save: Mock }, n = 0) => o.save.mock.calls[n][0] as { version: number; courses: Course[] };
const card = (el: HTMLElement, id: string) => el.querySelector(`[data-course="${id}"]`)!;

describe("transport — kursy", () => {
  it("pusty: „Zacznij od listy ze strony” zapisuje jeden kurs dojazdu z przystankami z configu", async () => {
    const { el, o } = await mount({}, { version: 0, courses: null }, null, []);
    btn(el, "Zacznij od listy ze strony").click();
    await flush();
    expect(saved(o).version).toBe(0);
    expect(saved(o).courses.map((k) => [k.dir, k.stops.map((s) => s.name)])).toEqual([["there", ["Dworzec", "Rynek"]]]);
  });

  it("karty: dojazdy, potem powroty; zajętość z limitem; cel i start; przystanki, spoza listy, bez przystanku", async () => {
    const { el } = await mount();
    expect([...el.querySelectorAll("[data-course]")].map((x) => x.getAttribute("data-course"))).toEqual(["d1", "r1", "r2"]);
    const d1 = card(el, "d1");
    expect(text(d1)).toContain("Dojazd · 13:30");
    expect(text(d1)).toContain("6 / 6 miejsc");
    expect(text(d1)).toContain("→ Kościół św. Anny");
    expect(text(d1.querySelector('[data-stop="a"]'))).toContain("Kowalscy — 2");
    expect(text(d1.querySelector("[data-unknown]"))).toContain("13:00 · Stary");
    expect(text(d1.querySelector("[data-none]"))).toContain("Bez przystanku: 3 os.");
    expect(d1.classList.contains("is-over")).toBe(false);
    expect(text(card(el, "r1"))).toContain("Start: Sala Sarah");
    expect(text(card(el, "r1"))).toContain("2 / 3 miejsc");
    expect(text(card(el, "r2"))).toContain("0 os.");
    expect(text(el.querySelector("[data-outside]"))).toContain("Kurs 02:00 · Las");
  });

  it("przepełniony kurs: czerwona ramka i ostrzeżenie", async () => {
    const d = doc();
    d.courses![0].seats = 5;
    const { el } = await mount({}, d);
    expect(card(el, "d1").classList.contains("is-over")).toBe(true);
    expect(text(card(el, "d1"))).toContain("przepełniony");
  });

  it("nowy kurs powrotu: godzina, limit, start z nazwą i miejscem", async () => {
    const { el, o } = await mount();
    btn(el, "+ Kurs powrotu").click();
    fill("cf-time", "02:30");
    fill("cf-seats", "40");
    fill("cf-place-name", "Hotel");
    fill("cf-place", "51.1, 17.03");
    submit();
    await flush();
    expect(saved(o).courses[3]).toMatchObject({ dir: "back", time: "02:30", seats: 40, place: { name: "Hotel", lat: 51.1, lng: 17.03 }, stops: [] });
    expect(modal()).toBeNull();
  });

  it("formularz kursu: zły limit i miejsce bez nazwy → błąd bez zapisu; puste miejsce → place null", async () => {
    const { el, o } = await mount();
    btn(card(el, "r2"), "Edytuj kurs").click();
    fill("cf-seats", "0");
    submit();
    await flush();
    expect(text(modal())).toContain("Limit miejsc");
    fill("cf-seats", "");
    fill("cf-place", "51.1, 17.03");
    submit();
    await flush();
    expect(text(modal())).toContain("nazwę miejsca");
    expect(o.save).not.toHaveBeenCalled();
    fill("cf-place", "");
    submit();
    await flush();
    expect(saved(o).courses[2]).toMatchObject({ id: "r2", seats: null, place: null, stops: [stop("rw", "Wrocław")] });
  });

  it("limit poniżej zajętości zapisuje się, karta pokazuje ostrzeżenie", async () => {
    const { el, o } = await mount();
    btn(card(el, "r1"), "Edytuj kurs").click();
    fill("cf-seats", "1");
    submit();
    await flush();
    expect(saved(o).courses[1].seats).toBe(1);
    expect(card(el, "r1").classList.contains("is-over")).toBe(true);
  });

  it("usunięcie kursu pyta z liczbą osób", async () => {
    const { el, o } = await mount();
    btn(card(el, "r1"), "Usuń kurs").click();
    expect(text(modal())).toContain("2 os.");
    btn(modal()!, "Usuń").click();
    await flush();
    expect(saved(o).courses.map((k) => k.id)).toEqual(["d1", "r2"]);
  });

  it("przystanki w kursie: dodanie, ↓, nazwa powtórzona tylko w obrębie kursu", async () => {
    const { el, o } = await mount();
    btn(card(el, "r1"), "+ Dodaj przystanek").click();
    fill("tf-name", "wrocław");
    fill("tf-time", "01:30");
    submit();
    await flush();
    expect(saved(o).courses[1].stops.map((s) => s.name)).toEqual(["Kąty", "wrocław"]);
    btn(card(el, "d1"), "+ Dodaj przystanek").click();
    fill("tf-name", "KĄTY");
    submit();
    await flush();
    expect(text(modal())).toContain("już jest");
    btn(modal()!, "Anuluj").click();
    btn(card(el, "d1").querySelector('[data-stop="a"]')!, "Niżej").click();
    await flush();
    expect(saved(o, 1).courses[0].stops.map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("zmiana nazwy przystanku wybranego w starych odpowiedziach (po nazwie) pyta najpierw; anulowanie nic nie zapisuje", async () => {
    const invs = [...riders(), rider("Stary", { wanted: true, seats: 2, stop: "Wrocław" })];
    const { el, o } = await mount({}, doc(), null, invs);
    btn(card(el, "d1").querySelector('[data-stop="a"]')!, "Edytuj").click();
    fill("tf-name", "Wrocław Dworzec");
    submit();
    await flush();
    expect(text(modal())).toContain("2 os.");
    expect(text(modal())).toContain("Spoza");
    btn(modal()!, "Anuluj").click();
    await flush();
    expect(o.save).not.toHaveBeenCalled();
    submit();
    await flush();
    btn(modal()!, "Zmień nazwę").click();
    await flush();
    expect(saved(o).courses[0].stops[0].name).toBe("Wrocław Dworzec");
  });

  it("zmiana nazwy przystanku z samymi nowymi odpowiedziami (po id) — bez pytania", async () => {
    const { el, o } = await mount();
    btn(card(el, "d1").querySelector('[data-stop="a"]')!, "Edytuj").click();
    fill("tf-name", "Wrocław Dworzec");
    submit();
    await flush();
    expect(saved(o).courses[0].stops[0].name).toBe("Wrocław Dworzec");
  });

  it("„Przenieś”: kursy tego samego kierunku, przystanki wybranego kursu, potem odświeżenie listy", async () => {
    const { el, o } = await mount();
    const row = card(el, "d1").querySelector('[data-rider="ZIELIŃS"]')!;
    btn(row, "Przenieś").click();
    const opts = [...document.querySelectorAll<HTMLOptionElement>("#mv-course option")].map((x) => x.value);
    expect(opts).toEqual(["d1"]);
    fill("mv-stop", "b");
    submit();
    await flush();
    expect(o.move).toHaveBeenCalledWith({ code: "ZIELIŃS", dir: "there", course: "d1", stop: "b" });
    expect(o.reload).toHaveBeenCalled();
    expect(modal()).toBeNull();
  });

  it("„Przenieś” na pełny kurs: najpierw potwierdzenie; anulowanie zostawia okno i nic nie wysyła", async () => {
    const { el, o } = await mount();
    btn(el.querySelector("[data-outside]")!, "Przenieś").click(); // Lis (2 os.), etykieta powrotu → kursy powrotu
    fill("mv-course", "r1");
    submit();
    await flush();
    expect(text(modal())).toContain("Kurs będzie przepełniony (4 / 3)");
    btn(modal()!, "Anuluj").click();
    await flush();
    expect(o.move).not.toHaveBeenCalled();
    expect(text(modal())).toContain("Przenieś: Lis");
    submit();
    await flush();
    btn(modal()!, "Przenieś").click();
    await flush();
    expect(o.move).toHaveBeenCalledWith({ code: "LIS", dir: "back", course: "r1", stop: "rk" });
  });

  it("„Powrót nieokreślony”: lista bez odpowiedzi o powrót i przypisanie powrotu", async () => {
    const { el, o } = await mount();
    const box = el.querySelector("[data-back-unknown]")!;
    expect(text(box)).toContain("Powrót nieokreślony: 3 os.");
    expect(text(box)).toContain("Zieliński — 3");
    btn(box, "Przypisz powrót").click();
    fill("mv-course", "r2");
    submit();
    await flush();
    expect(o.move).toHaveBeenCalledWith({ code: "ZIELIŃS", dir: "back", course: "r2", stop: "rw" });
  });

  it("błąd przeniesienia → komunikat w oknie, okno zostaje", async () => {
    const { el } = await mount({ move: vi.fn().mockRejectedValue(new AdminError("invalid", "Ten gość nie jedzie autobusem")) });
    btn(el.querySelector("[data-back-unknown]")!, "Przypisz powrót").click();
    fill("mv-course", "r2");
    submit();
    await flush();
    expect(text(modal())).toContain("Ten gość nie jedzie autobusem");
  });

  it("conflict przy zapisie → komunikat z „Odśwież”", async () => {
    const { el } = await mount({ save: vi.fn().mockRejectedValue(new AdminError("conflict")) });
    btn(card(el, "d1").querySelector('[data-stop="a"]')!, "Niżej").click();
    await flush();
    expect(text(el)).toContain("Ktoś inny");
    expect(btn(el, "Odśwież")).toBeTruthy();
  });

  it("link kierowcy: brak → „Utwórz link”; potem adres, kopiowanie i „Nowy link” z potwierdzeniem", async () => {
    const { el, o } = await mount();
    btn(el, "Utwórz link").click();
    await flush();
    expect(text(el)).toContain("https://wesele.example/kierowca/?k=NOWYKLUCZ234");
    btn(el, "Kopiuj").click();
    expect(o.onCopy).toHaveBeenCalledWith("https://wesele.example/kierowca/?k=NOWYKLUCZ234");
    o.newKey.mockResolvedValue("DRUGIKLUCZ23");
    btn(el, "Nowy link").click();
    btn(modal()!, "Nowy link").click();
    await flush();
    expect(text(el)).toContain("k=DRUGIKLUCZ23");
  });
});
