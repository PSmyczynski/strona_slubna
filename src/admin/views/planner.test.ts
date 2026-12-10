import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { createPlannerView } from "./planner";
import { AdminError } from "../types";
import type { AdminInvitation, PlannerDoc } from "../types";

const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = async () => { for (let i = 0; i < 6; i++) await tick(); };
beforeEach(() => { document.body.innerHTML = ""; });

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const yes = (code: string, ...names: string[]): AdminInvitation => ({
  code, envelopeName: code, slots: slots(...names), plusOne: false, bus: false, lodging: false, notes: "", respondedAt: null,
  response: { attendance: Object.fromEntries(names.map((_, i) => [`p${i + 1}`, true])), companion: null, bus: null, lodging: null, notes: "" },
});
const doc = (): PlannerDoc => ({
  version: 3, budget: null,
  items: [{ id: "i1", category: "Przyjęcie", name: "Sala", vendor: "", note: "", pricing: "perGuest", amount: 38000,
    payments: [{ amount: 500000, due: "2027-02-01", paid: false }] }],
  tasks: [
    { id: "t1", title: "DJ", due: "2027-05-01", who: "", done: false },
    { id: "t2", title: "Fotograf", due: null, who: "", done: false },
  ],
});
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s/g, "");

async function mount(over: Record<string, Mock> = {}, d: PlannerDoc = doc()) {
  const o = Object.assign({
    load: vi.fn().mockResolvedValue(d),
    save: vi.fn().mockImplementation(async (x: PlannerDoc) => ({ ...structuredClone(x), version: x.version + 1 })),
    notify: vi.fn(),
  }, over);
  const v = createPlannerView({ ...o, weddingDate: "2028-08-18", today: () => "2027-03-01" });
  document.body.append(v.el);
  v.update([yes("AAAAAAA", "Anna", "Bartek")]);
  await flush();
  return { o, v, el: v.el };
}
const btn = (root: ParentNode, label: string) =>
  [...root.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(label)) as HTMLButtonElement;
const modal = () => document.querySelector(".adm-modal") as HTMLElement | null;
const fill = (id: string, value: string) => {
  const i = document.getElementById(id) as HTMLInputElement;
  i.value = value;
  i.dispatchEvent(new Event("input"));
};
const submit = () => (modal()!.querySelector("form") as HTMLFormElement).requestSubmit();

describe("planer", () => {
  it("pusty: lista startowa zapisuje 17 wydatków na wersji 0; „od zera” nic nie zapisuje", async () => {
    const empty = { budget: null, items: [], tasks: [], version: 0 };
    const { el, o } = await mount({}, empty);
    btn(el, "Zacznij od zera").click();
    expect(o.save).not.toHaveBeenCalled();
    expect(btn(el, "+ Dodaj wydatek")).toBeTruthy();

    const second = await mount({}, empty);
    btn(second.el, "Zacznij od gotowej listy").click();
    await flush();
    const saved = second.o.save.mock.calls[0][0] as PlannerDoc;
    expect(saved.version).toBe(0);
    expect(saved.items).toHaveLength(17);
    expect(saved.tasks.length).toBeGreaterThan(5);
  });

  it("koszt za osobę liczy z RSVP i przelicza po update bez ponownego wczytania", async () => {
    const { el, v, o } = await mount();
    expect(text(el.querySelector('[data-tile="planned"]'))).toContain("760,00zł");
    v.update([yes("AAAAAAA", "Anna", "Bartek"), yes("BBBBBBB", "Cezary")]);
    expect(text(el.querySelector('[data-tile="planned"]'))).toContain("1140,00zł");
    expect(text(el.querySelector('[data-item="i1"]'))).toContain("×3os.");
    expect(o.load).toHaveBeenCalledTimes(1);
  });

  it("odhaczenie zadania zapisuje done na bieżącej wersji; kolejny zapis na wersji zwróconej", async () => {
    const { el, o } = await mount();
    (el.querySelector('[data-task-done="t1"]') as HTMLInputElement).click();
    await flush();
    expect(o.save.mock.calls[0][0]).toMatchObject({ version: 3, tasks: [{ id: "t1", done: true }, { id: "t2", done: false }] });
    (el.querySelector('[data-task-done="t2"]') as HTMLInputElement).click();
    await flush();
    expect(o.save.mock.calls[1][0].version).toBe(4);
  });

  it("zapis w toku blokuje kolejne kliknięcia", async () => {
    let resolve!: (d: PlannerDoc) => void;
    const { el, o } = await mount({ save: vi.fn(() => new Promise<PlannerDoc>((r) => { resolve = r; })) });
    (el.querySelector('[data-task-done="t1"]') as HTMLInputElement).click();
    (el.querySelector('[data-task-done="t2"]') as HTMLInputElement)?.click();
    (el.querySelector('[data-paid="i1:0"]') as HTMLInputElement)?.click();
    expect(o.save).toHaveBeenCalledTimes(1);
    resolve({ ...doc(), version: 4 });
    await flush();
  });

  it("konflikt przy zapisie formularza: formularz zostaje, komunikat i „Odśwież” wczytuje dokument", async () => {
    const { el, o } = await mount({ save: vi.fn().mockRejectedValue(new AdminError("conflict")) });
    btn(el, "+ Dodaj wydatek").click();
    fill("pf-name", "Fotograf");
    fill("pf-amount", "6500");
    submit();
    await flush();
    expect(modal()).not.toBeNull();
    expect((document.getElementById("pf-name") as HTMLInputElement).value).toBe("Fotograf");
    expect(modal()!.textContent).toContain("Ktoś inny właśnie zapisał zmiany");
    btn(modal()!, "Odśwież").click();
    await flush();
    expect(o.load).toHaveBeenCalledTimes(2);
    expect(modal()).not.toBeNull();
  });

  it("błąd serwera przy zapisie: formularz zostaje z komunikatem", async () => {
    const { el } = await mount({ save: vi.fn().mockRejectedValue(new AdminError("network")) });
    btn(el, "+ Dodaj zadanie").click();
    fill("pt-title", "Obrączki");
    submit();
    await flush();
    expect(modal()!.textContent).toContain("Brak połączenia");
    expect((document.getElementById("pt-title") as HTMLInputElement).value).toBe("Obrączki");
  });

  it("dodanie wydatku z zaliczką zapisuje grosze i zamyka formularz", async () => {
    const { el, o } = await mount();
    btn(el, "+ Dodaj wydatek").click();
    fill("pf-name", "Fotograf");
    fill("pf-amount", "6 500");
    btn(modal()!, "+ Dodaj płatność").click();
    fill("pf-pay-amount-0", "1500,50");
    fill("pf-pay-due-0", "2027-04-15");
    submit();
    await flush();
    const saved = o.save.mock.calls[0][0] as PlannerDoc;
    expect(saved.items[1]).toMatchObject({ name: "Fotograf", pricing: "fixed", amount: 650000,
      payments: [{ amount: 150050, due: "2027-04-15", paid: false }] });
    expect(modal()).toBeNull();
  });

  it("ponowienie po błędzie sieci zapisuje ten sam wydatek (to samo id), nie duplikat", async () => {
    const save = vi.fn()
      .mockRejectedValueOnce(new AdminError("network"))
      .mockImplementation(async (x: PlannerDoc) => ({ ...structuredClone(x), version: x.version + 1 }));
    const { el } = await mount({ save });
    btn(el, "+ Dodaj wydatek").click();
    fill("pf-name", "Fotograf");
    submit();
    await flush();
    submit();
    await flush();
    expect(save.mock.calls[1][0].items[1].id).toBe(save.mock.calls[0][0].items[1].id);
  });

  it("bez crypto.randomUUID (http w sieci domowej) dodanie zadania działa", async () => {
    const orig = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      const { el, o } = await mount();
      btn(el, "+ Dodaj zadanie").click();
      fill("pt-title", "Obrączki");
      submit();
      await flush();
      expect(o.save.mock.calls[0][0].tasks[2].id).toMatch(/^[A-Za-z0-9_-]{1,20}$/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: orig, configurable: true });
    }
  });

  it("kwota ujemna: komunikat, bez zapisu", async () => {
    const { el, o } = await mount();
    btn(el, "+ Dodaj wydatek").click();
    fill("pf-name", "Fotograf");
    fill("pf-amount", "-5");
    submit();
    await flush();
    expect(o.save).not.toHaveBeenCalled();
    expect(modal()!.textContent).toContain("Kwota: liczba w złotych");
  });

  it("najbliższe terminy: płatność po terminie oznaczona", async () => {
    const { el } = await mount();
    const rows = [...el.querySelectorAll("[data-deadline]")];
    expect(rows).toHaveLength(2);
    expect(rows[0].hasAttribute("data-overdue")).toBe(true);
    expect(rows[0].textContent).toContain("po terminie");
    expect(rows[1].hasAttribute("data-overdue")).toBe(false);
  });

  it("usunięcie pyta o potwierdzenie; anulowanie nic nie zapisuje", async () => {
    const { el, o } = await mount();
    btn(el.querySelector('[data-item="i1"]')!, "Usuń").click();
    btn(modal()!, "Anuluj").click();
    await flush();
    expect(o.save).not.toHaveBeenCalled();
    btn(el.querySelector('[data-item="i1"]')!, "Usuń").click();
    btn(modal()!, "Usuń").click();
    await flush();
    expect(o.save.mock.calls[0][0].items).toEqual([]);
  });
});
