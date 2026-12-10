import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { createTransportView } from "./transport";
import { AdminError } from "../types";
import type { AdminInvitation, TransportDoc, TransportStop } from "../types";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 6; i++) await tick(); };
beforeEach(() => { document.body.innerHTML = ""; });

const stop = (id: string, name: string, o: Partial<TransportStop> = {}): TransportStop => ({ id, name, time: null, lat: null, lng: null, ...o });
const rider = (envelopeName: string, seats: number, at: string | null): AdminInvitation => ({
  code: envelopeName.slice(0, 7).toUpperCase(), envelopeName, slots: ["A", "", "", "", "", "", "", ""], plusOne: false, bus: true, lodging: false,
  notes: "", respondedAt: null,
  response: { attendance: { p1: true }, companion: null, bus: { wanted: true, seats, stop: at }, lodging: null, notes: "" },
});
const doc = (): TransportDoc => ({ version: 2, stops: [stop("a", "Wrocław", { time: "14:00" }), stop("b", "Kąty")] });
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

async function mount(over: Record<string, Mock> = {}, d: TransportDoc = doc(), key: string | null = null) {
  const o = Object.assign({
    load: vi.fn().mockResolvedValue({ doc: d, driverKey: key }),
    save: vi.fn().mockImplementation(async (x: TransportDoc) => ({ ...structuredClone(x), version: x.version + 1 })),
    newKey: vi.fn().mockResolvedValue("NOWYKLUCZ234"),
    onCopy: vi.fn(),
    notify: vi.fn(),
  }, over);
  const v = createTransportView({ ...o, starterNames: ["Dworzec", "Rynek"], destination: "Kościół św. Anny", base: "https://wesele.example" });
  document.body.append(v.el);
  v.update([rider("Kowalscy", 2, "Wrocław"), rider("Nowak", 1, "Stary przystanek"), rider("Zieliński", 3, null)]);
  await flush();
  return { o, v, el: v.el };
}
const btn = (root: ParentNode, label: string) =>
  [...root.querySelectorAll("button")].find((b) => (b.textContent?.trim() ?? "").startsWith(label) || b.getAttribute("aria-label")?.startsWith(label)) as HTMLButtonElement;
const modal = () => document.querySelector(".adm-modal") as HTMLElement | null;
const fill = (id: string, value: string) => {
  const i = document.getElementById(id) as HTMLInputElement;
  i.value = value;
  i.dispatchEvent(new Event("input"));
};
const submit = () => (modal()!.querySelector("form") as HTMLFormElement).requestSubmit();
const saved = (o: { save: Mock }, n = 0) => o.save.mock.calls[n][0] as TransportDoc & { stops: TransportStop[] };

describe("transport", () => {
  it("pusty: „Zacznij od listy ze strony” zapisuje przystanki z configu w kolejności", async () => {
    const { el, o } = await mount({}, { version: 0, stops: null });
    expect(text(el)).not.toContain("trzeba przenieść"); // przed zapisem to nie zmiana nazwy — lista z pliku strony
    btn(el, "Zacznij od listy ze strony").click();
    await flush();
    expect(saved(o).version).toBe(0);
    expect(saved(o).stops.map((s) => s.name)).toEqual(["Dworzec", "Rynek"]);
  });

  it("przystanki: godzina, liczba osób, kto; spoza listy z ostrzeżeniem; bez przystanku; cel trasy", async () => {
    const { el } = await mount();
    const a = el.querySelector('[data-stop="a"]')!;
    expect(text(a)).toContain("14:00");
    expect(text(a)).toContain("2 os.");
    expect(text(a)).toContain("Kowalscy — 2");
    expect(text(el.querySelector('[data-stop="b"]'))).toContain("0 os.");
    const unknown = el.querySelector("[data-unknown]")!;
    expect(text(unknown)).toContain("Stary przystanek");
    expect(text(unknown)).toContain("trzeba przenieść");
    expect(text(el.querySelector("[data-none]"))).toContain("Bez przystanku: 3 os.");
    expect(text(el)).toContain("Kościół św. Anny");
  });

  it("dodanie przystanku z miejscem i godziną", async () => {
    const { el, o } = await mount();
    btn(el, "+ Dodaj przystanek").click();
    fill("tf-name", "Oleśnica");
    fill("tf-time", "13:30");
    fill("tf-place", "51.1, 17.03");
    submit();
    await flush();
    expect(saved(o).stops[2]).toMatchObject({ name: "Oleśnica", time: "13:30", lat: 51.1, lng: 17.03 });
    expect(modal()).toBeNull();
  });

  it("krótki link Map Google → prośba o współrzędne, formularz zostaje, brak zapisu", async () => {
    const { el, o } = await mount();
    btn(el, "+ Dodaj przystanek").click();
    fill("tf-name", "Oleśnica");
    fill("tf-place", "https://maps.app.goo.gl/xyz");
    submit();
    await flush();
    expect(o.save).not.toHaveBeenCalled();
    expect(text(modal())).toContain("współrzędne");
  });

  it("nazwa powtórzona (inna wielkość liter) → błąd w formularzu", async () => {
    const { el, o } = await mount();
    btn(el, "+ Dodaj przystanek").click();
    fill("tf-name", "wrocław");
    submit();
    await flush();
    expect(o.save).not.toHaveBeenCalled();
    expect(text(modal())).toContain("już jest");
  });

  it("↓ zmienia kolejność; usunięcie pyta o potwierdzenie", async () => {
    const { el, o } = await mount();
    btn(el.querySelector('[data-stop="a"]')!, "Niżej").click();
    await flush();
    expect(saved(o).stops.map((s) => s.id)).toEqual(["b", "a"]);
    btn(el.querySelector('[data-stop="b"]')!, "Usuń").click();
    expect(o.save).toHaveBeenCalledTimes(1);
    btn(modal()!, "Usuń").click();
    await flush();
    expect(saved(o, 1).stops.map((s) => s.id)).toEqual(["a"]);
  });

  it("zmiana nazwy przystanku, który ktoś wybrał → ostrzeżenie w formularzu", async () => {
    const { el } = await mount();
    btn(el.querySelector('[data-stop="a"]')!, "Edytuj").click();
    expect((document.getElementById("tf-name") as HTMLInputElement).value).toBe("Wrocław");
    expect(text(modal())).not.toContain("starą nazwą");
    fill("tf-name", "Wrocław Główny");
    expect(text(modal())).toContain("starą nazwą");
  });

  it("conflict przy zapisie → komunikat z „Odśwież”", async () => {
    const { el } = await mount({ save: vi.fn().mockRejectedValue(new AdminError("conflict")) });
    btn(el.querySelector('[data-stop="a"]')!, "Niżej").click();
    await flush();
    expect(text(el)).toContain("Ktoś inny");
    expect(btn(el, "Odśwież")).toBeTruthy();
  });

  it("link kierowcy: brak → „Utwórz link”; potem adres, kopiowanie i „Nowy link” z potwierdzeniem", async () => {
    const { el, o } = await mount();
    btn(el, "Utwórz link").click();
    await flush();
    expect(o.newKey).toHaveBeenCalledTimes(1);
    expect(text(el)).toContain("https://wesele.example/kierowca/?k=NOWYKLUCZ234");
    btn(el, "Kopiuj").click();
    expect(o.onCopy).toHaveBeenCalledWith("https://wesele.example/kierowca/?k=NOWYKLUCZ234");
    o.newKey.mockResolvedValue("DRUGIKLUCZ23");
    btn(el, "Nowy link").click();
    expect(o.newKey).toHaveBeenCalledTimes(1);
    btn(modal()!, "Nowy link").click();
    await flush();
    expect(text(el)).toContain("k=DRUGIKLUCZ23");
  });
});
