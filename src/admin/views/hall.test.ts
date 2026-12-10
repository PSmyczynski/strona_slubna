import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { createHallView } from "./hall";
import { AdminError } from "../types";
import type { AdminInvitation, HallDoc } from "../types";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 6; i++) await tick(); };
beforeEach(() => { document.body.innerHTML = ""; });

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const invs: AdminInvitation[] = [
  { code: "AAAAAAA", envelopeName: "Kochani", slots: slots("Anna", "Bartek"), plusOne: false, bus: false, lodging: false, notes: "",
    respondedAt: null, response: { attendance: { p1: true, p2: false }, companion: null, bus: null, lodging: null, notes: "" } },
  { code: "CCCCCCC", envelopeName: "Zielińscy", slots: slots("Łucja"), plusOne: false, bus: false, lodging: false, notes: "",
    respondedAt: null, response: null },
];
const doc = (): HallDoc => ({
  version: 3,
  hall: { imageId: null, aspect: 1.5, tables: [
    { id: "t1", label: "1", shape: "round", x: 0.3, y: 0.4, size: 0.14, rotated: false, seats: 4 },
    { id: "t2", label: "2", shape: "rect", x: 0.7, y: 0.4, size: 0.3, rotated: false, seats: 6 },
  ] },
  assignments: { "AAAAAAA:p2": { table: "t1", seat: 1 }, "ZZZZZZZ:p1": { table: "t1", seat: 2 } },
});

async function mount(over: Record<string, Mock> = {}) {
  const o = Object.assign({ load: vi.fn().mockResolvedValue(doc()), save: vi.fn().mockImplementation(async (d: HallDoc) => ({ ...d, version: d.version + 1 })),
    uploadImage: vi.fn(), notify: vi.fn() }, over);
  const v = createHallView(o);
  document.body.append(v.el);
  v.update(invs);
  await flush();
  return { o, v, el: v.el };
}
const btn = (root: ParentNode, text: string) =>
  [...root.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(text)) as HTMLButtonElement;
const counter = (el: HTMLElement) => el.querySelector("[data-unseated]")!.textContent;

describe("plan sali", () => {
  it("rysuje stoły i krzesła, licznik liczy yes + pending bez miejsca", async () => {
    const { el } = await mount();
    expect(el.querySelectorAll("svg [data-table]")).toHaveLength(2);
    expect(el.querySelectorAll("svg [data-seat]")).toHaveLength(10);
    expect(counter(el)).toContain("Bez miejsca: 2"); // Anna (tak) + Łucja (bez odpowiedzi); Bartek odmówił
  });
  it("oznacza krzesło osoby, która odmówiła, i osierocone przypisanie", async () => {
    const { el } = await mount();
    btn(el, "Stół 1").click();
    const chairs = [...el.querySelectorAll("[data-chair]")].map((x) => x.textContent);
    expect(chairs[1]).toContain("nie będzie");
    expect(chairs[2]).toContain("brak osoby");
    expect(el.querySelector('svg [data-table="t1"] [data-seat="1"]')!.getAttribute("class")).toContain("is-declined");
  });
  it("krzesło → lista z wyszukiwaniem → posadzenie; osoba siedzi tylko raz", async () => {
    const { el } = await mount();
    btn(el, "Stół 1").click();
    btn(el, "1.").click();
    const dlg = document.querySelector(".adm-modal")!;
    const search = dlg.querySelector<HTMLInputElement>("input")!;
    search.value = "lucja";
    search.dispatchEvent(new Event("input"));
    const opts = dlg.querySelectorAll("[data-person]");
    expect(opts).toHaveLength(1);
    (opts[0] as HTMLButtonElement).click();
    expect(document.querySelector(".adm-modal")).toBeNull();
    expect(counter(el)).toContain("Bez miejsca: 1");
    expect(el.querySelector("[data-chair]")!.textContent).toContain("Łucja");
    // ta sama osoba na krzesło 4 — znika z krzesła 1
    btn(el, "4.").click();
    const again = [...document.querySelectorAll<HTMLButtonElement>(".adm-modal [data-person]")].find((b) => b.textContent?.includes("Łucja"))!;
    expect(again.textContent).toContain("stół 1, krzesło 1");
    again.click();
    const chairs = [...el.querySelectorAll("[data-chair]")].map((x) => x.textContent);
    expect(chairs[0]).toContain("wolne");
    expect(chairs[3]).toContain("Łucja");
  });
  it("usunięcie stołu usuwa jego przypisania; zmniejszenie liczby krzeseł zwalnia nadmiarowe", async () => {
    const { el, o } = await mount();
    btn(el, "Stół 1").click();
    const seats = el.querySelector<HTMLInputElement>("[data-field=seats]")!;
    seats.value = "2";
    seats.dispatchEvent(new Event("change"));
    expect(el.querySelectorAll('svg [data-table="t1"] [data-seat]')).toHaveLength(2);
    btn(el, "Usuń stół").click();
    btn(document.querySelector(".adm-modal")!, "Usuń").click();
    await flush();
    expect(el.querySelectorAll("svg [data-table]")).toHaveLength(1);
    btn(el, "Zapisz plan").click();
    await flush();
    const saved = o.save.mock.calls[0][0] as HallDoc;
    expect(saved.version).toBe(3);
    expect(saved.hall.tables.map((x) => x.id)).toEqual(["t2"]);
    expect(saved.assignments).toEqual({});
    expect(o.notify).toHaveBeenCalledWith("Plan zapisany");
  });
  it("dodaj stół: nowy, zaznaczony, kolejny numer", async () => {
    const { el } = await mount();
    btn(el, "+ Stół okrągły").click();
    expect(el.querySelectorAll("svg [data-table]")).toHaveLength(3);
    expect(el.querySelector<HTMLInputElement>("[data-field=label]")!.value).toBe("3");
    expect(btn(el, "Zapisz plan").disabled).toBe(false);
  });
  it("przeciąganie stołu wskaźnikiem zmienia położenie", async () => {
    const { el, o } = await mount();
    const svg = el.querySelector("svg")!;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500, right: 1000, bottom: 500, x: 0, y: 0, toJSON() {} });
    const fire = (type: string, target: Element, x: number, y: number) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    fire("pointerdown", svg.querySelector('[data-table="t2"] rect')!, 700, 200);
    fire("pointermove", svg, 800, 250);
    fire("pointerup", svg, 800, 250);
    btn(el, "Zapisz plan").click();
    await flush();
    const t2 = (o.save.mock.calls[0][0] as HallDoc).hall.tables[1];
    expect(t2.x).toBeCloseTo(0.8);
    expect(t2.y).toBeCloseTo(0.5);
  });
  it("znaczniki: dodaj, przeciągnij, zmień napis, usuń — zapis w hall.markers", async () => {
    const { el, o } = await mount();
    const svg = el.querySelector("svg")!;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500, right: 1000, bottom: 500, x: 0, y: 0, toJSON() {} });
    const fire = (type: string, target: Element, x: number, y: number) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    btn(el, "+ Wejście główne").click();
    btn(el, "+ DJ").click();
    expect([...svg.querySelectorAll("[data-marker] .hall-marker__label")].map((x) => x.textContent)).toEqual(["Wejście główne", "DJ"]);
    // DJ jest zaznaczony: panel z napisem
    const label = el.querySelector<HTMLInputElement>("[data-field=marker-label]")!;
    label.value = "DJ Marek";
    label.dispatchEvent(new Event("input"));
    // przeciągnij wejście (0.5, 0.5) o 100 px w prawo i 50 w dół
    fire("pointerdown", svg.querySelector("[data-marker] circle")!, 500, 250);
    fire("pointermove", svg, 600, 300);
    fire("pointerup", svg, 600, 300);
    btn(el, "Zapisz plan").click();
    await flush();
    const saved = (o.save.mock.calls[0][0] as HallDoc).hall.markers!;
    expect(saved.map((m) => [m.kind, m.label])).toEqual([["main", ""], ["dj", "DJ Marek"]]);
    expect(saved[0].x).toBeCloseTo(0.6);
    expect(saved[0].y).toBeCloseTo(0.6);
    // klik bez ruchu → panel znacznika → usuń
    fire("pointerdown", svg.querySelector("[data-marker] circle")!, 600, 300);
    fire("pointerup", svg, 600, 300);
    btn(el, "Usuń znacznik").click();
    expect(svg.querySelectorAll("[data-marker]")).toHaveLength(1);
    btn(el, "Zapisz plan").click();
    await flush();
    expect((o.save.mock.calls[1][0] as HallDoc).hall.markers!.map((m) => m.kind)).toEqual(["dj"]);
  });
  it("„Inne” pyta o nazwę (wymagana, najwyżej 20 znaków)", async () => {
    const { el } = await mount();
    btn(el, "+ Inne").click();
    const dlg = document.querySelector(".adm-modal")!;
    const input = dlg.querySelector<HTMLInputElement>("input")!;
    expect(input.maxLength).toBe(20);
    btn(dlg, "Dodaj").click();
    expect(dlg.querySelector("[role=alert]")!.textContent).toContain("Wpisz nazwę");
    input.value = "Fotobudka";
    btn(dlg, "Dodaj").click();
    expect(document.querySelector(".adm-modal")).toBeNull();
    expect(el.querySelector("svg [data-marker] .hall-marker__label")!.textContent).toBe("Fotobudka");
  });
  it("plan bez pola markers wczytuje się jako []; przybliżanie w granicach 1×–4×", async () => {
    const { el, o } = await mount();
    const svg = el.querySelector("svg")!;
    const full = "0 0 1000 666.6666666666666";
    const zoom = (label: string) => el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
    expect(svg.getAttribute("viewBox")).toBe(full);
    for (let i = 0; i < 8; i++) zoom("Przybliż");
    expect(Number(svg.getAttribute("viewBox")!.split(" ")[2])).toBe(250);
    btn(el, "+ Stół okrągły").click(); // przerysowanie zachowuje przybliżenie
    expect(Number(svg.getAttribute("viewBox")!.split(" ")[2])).toBe(250);
    btn(el, "Dopasuj").click();
    expect(svg.getAttribute("viewBox")).toBe(full);
    zoom("Oddal");
    expect(svg.getAttribute("viewBox")).toBe(full);
    btn(el, "Zapisz plan").click();
    await flush();
    expect((o.save.mock.calls[0][0] as HallDoc).hall.markers).toEqual([]);
  });
  it("conflict przy zapisie: komunikat i odświeżenie planu z serwera", async () => {
    const { el, o } = await mount({ save: vi.fn().mockRejectedValue(new AdminError("conflict")) });
    btn(el, "+ Stół prostokątny").click();
    btn(el, "Zapisz plan").click();
    await flush();
    expect(el.querySelector("[role=alert]")!.textContent).toMatch(/odśwież/i);
    btn(el, "Odśwież plan").click();
    await flush();
    expect(o.load).toHaveBeenCalledTimes(2);
    expect(el.querySelectorAll("svg [data-table]")).toHaveLength(2);
  });
});
