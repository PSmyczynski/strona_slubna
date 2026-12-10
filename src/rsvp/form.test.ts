import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/types";
import type { Api, Invitation, RsvpResponse, StopOption } from "../api/types";
import { copy } from "../copy";
import { mountRsvp } from "./form";

const contact = [{ name: "Natalia", phone: "+48 600 100 200" }];
const inv = (o: Partial<Invitation> = {}): Invitation => ({
  code: "K7M2PQX",
  envelopeName: "Anna i Marek",
  people: [{ id: "p1", name: "Anna" }, { id: "p2", name: "Marek" }],
  plusOne: true,
  bus: true,
  lodging: true,
  response: null,
  ...o,
});

let el: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '<div id="r"></div>';
  el = document.getElementById("r")!;
});

function apiWith(submit: Api["submitRsvp"]): Api {
  return { submitRsvp: submit } as unknown as Api;
}
const mount = (api: Api, i = inv(), over: { deadline?: string | null; now?: Date; stops?: StopOption[] } = {}) =>
  mountRsvp(el, {
    invitation: i,
    api,
    stops: over.stops ?? [{ name: "Oleśnica", time: null }],
    deadline: over.deadline ?? null,
    now: over.now ?? new Date("2028-01-01T10:00:00Z"),
    contact,
  });
const radio = (name: string, value: string) =>
  el.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!;
const pick = (name: string, value: string) => {
  const r = radio(name, value);
  r.checked = true;
  r.dispatchEvent(new Event("change", { bubbles: true }));
};
const submitBtn = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const flush = () => new Promise((r) => setTimeout(r, 0));

function fillValid() {
  pick("att-p1", "yes");
  pick("att-p2", "no");
  pick("bus", "yes");
  const stop = el.querySelector<HTMLSelectElement>('select[name="bus-stop"]')!;
  stop.value = "Oleśnica";
  stop.dispatchEvent(new Event("change", { bubbles: true }));
  const seats = el.querySelector<HTMLSelectElement>('select[name="bus-seats"]')!;
  seats.value = "1";
  seats.dispatchEvent(new Event("change", { bubbles: true }));
  pick("lodging", "no");
}

describe("mountRsvp", () => {
  it("brak pola osoby towarzyszącej w DOM, gdy plusOne=false", () => {
    mount(apiWith(vi.fn()), inv({ plusOne: false }));
    expect(el.querySelector('[name="companion"]')).toBeNull();
    expect(el.querySelector('[name="companion-check"]')).toBeNull();
  });

  it("podwójne kliknięcie „Wyślij” wywołuje submitRsvp raz, przycisk disabled w trakcie", async () => {
    let resolve!: (v: { ok: true; submittedAt: string }) => void;
    const submit = vi.fn(() => new Promise<{ ok: true; submittedAt: string }>((r) => (resolve = r)));
    mount(apiWith(submit));
    fillValid();
    submitBtn().click();
    expect(submitBtn().disabled).toBe(true);
    submitBtn().click();
    el.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    expect(submit).toHaveBeenCalledTimes(1);
    resolve({ ok: true, submittedAt: "x" });
    await flush();
  });

  it("błąd sieci → komunikat i zachowane wartości", async () => {
    const submit = vi.fn().mockRejectedValue(new ApiError("network"));
    mount(apiWith(submit));
    fillValid();
    el.querySelector<HTMLTextAreaElement>("textarea[name=notes]")!.value = "do zobaczenia na parkiecie";
    el.querySelector("textarea[name=notes]")!.dispatchEvent(new Event("input", { bubbles: true }));
    submitBtn().click();
    await flush();
    expect(el.textContent).toContain(copy.sendFailed);
    expect(radio("att-p1", "yes").checked).toBe(true);
    expect(radio("att-p2", "no").checked).toBe(true);
    expect(el.querySelector<HTMLTextAreaElement>("textarea[name=notes]")!.value).toBe("do zobaczenia na parkiecie");
    expect(submitBtn().disabled).toBe(false);
  });

  it("błąd serwera → grzeczny komunikat, wartości zachowane", async () => {
    mount(apiWith(vi.fn().mockRejectedValue(new ApiError("server"))));
    fillValid();
    submitBtn().click();
    await flush();
    expect(el.textContent).toContain(copy.sendRejected);
    expect(radio("att-p1", "yes").checked).toBe(true);
  });

  it("sukces → podziękowanie z podsumowaniem i „Zmień odpowiedź”", async () => {
    const submit = vi.fn(async (_c: string, _r: RsvpResponse) => ({ ok: true as const, submittedAt: "x" }));
    mount(apiWith(submit));
    pick("att-p1", "yes");
    pick("att-p2", "yes");
    pick("bus", "yes");
    const stop = el.querySelector<HTMLSelectElement>('select[name="bus-stop"]')!;
    stop.value = "Oleśnica";
    stop.dispatchEvent(new Event("change", { bubbles: true }));
    pick("lodging", "no");
    submitBtn().click();
    await flush();
    expect(submit).toHaveBeenCalledTimes(1);
    const sent = submit.mock.calls[0][1];
    expect(sent.bus).toEqual({ wanted: true, seats: 2, stop: "Oleśnica" });
    expect(el.textContent).toContain("Anna — będzie");
    expect(el.textContent).toContain("Autobus: 2 miejsca, Oleśnica");
    const change = [...el.querySelectorAll("button")].find((b) => b.textContent === "Zmień odpowiedź")!;
    expect(change).toBeTruthy();
    change.click();
    expect(radio("att-p1", "yes").checked).toBe(true);
  });

  it("nieprawidłowy formularz: błędy, fokus na pierwszym polu, brak wysyłki", async () => {
    const submit = vi.fn();
    mount(apiWith(submit));
    pick("att-p1", "yes");
    submitBtn().click();
    await flush();
    expect(submit).not.toHaveBeenCalled();
    const alerts = el.querySelectorAll("[data-error]:not([hidden])");
    expect(alerts.length).toBeGreaterThan(0);
    expect(el.textContent).toContain("Zaznacz, czy Marek będzie");
    expect(document.activeElement).toBe(radio("att-p2", "yes"));
    expect(radio("att-p2", "yes").getAttribute("aria-describedby")).toBeTruthy();
  });

  it("istniejąca odpowiedź → formularz wstępnie wypełniony", () => {
    const response: RsvpResponse = {
      attendance: { p1: true, p2: false },
      companion: "Ola",
      bus: { wanted: false, seats: 0, stop: null },
      lodging: { wanted: true, persons: 2, notes: "cicho" },
      notes: "uwaga",
    };
    mount(apiWith(vi.fn()), inv({ response }));
    expect(radio("att-p1", "yes").checked).toBe(true);
    expect(radio("att-p2", "no").checked).toBe(true);
    expect(el.querySelector<HTMLInputElement>('input[name="companion"]')!.value).toBe("Ola");
    expect(radio("bus", "no").checked).toBe(true);
    expect(radio("lodging", "yes").checked).toBe(true);
    expect(el.querySelector<HTMLTextAreaElement>("textarea[name=notes]")!.value).toBe("uwaga");
  });

  it("termin w nagłówku wielkimi literami, z polską nazwą miesiąca", () => {
    mount(apiWith(vi.fn()), inv(), { deadline: "2028-06-30" });
    expect(el.querySelector("header")!.textContent).toContain(copy.rsvp.until("30 CZERWCA 2028"));
    el.replaceChildren();
    mount(apiWith(vi.fn()), inv(), { deadline: "30.06.2028" });
    expect(el.querySelector("header")!.textContent).not.toContain("DO ");
  });

  it("po terminie → brak formularza, prośba o kontakt i telefon", () => {
    mount(apiWith(vi.fn()), inv(), { deadline: "2028-06-30", now: new Date("2028-07-02T10:00:00Z") });
    expect(el.querySelector("form")).toBeNull();
    expect(el.textContent).toContain(copy.rsvp.closedLead);
    expect(el.querySelector('a[href="tel:+48600100200"]')).toBeTruthy();
  });

  it("ApiError deadline przy wysyłce → widok zamknięty", async () => {
    mount(apiWith(vi.fn().mockRejectedValue(new ApiError("deadline"))));
    fillValid();
    submitBtn().click();
    await flush();
    expect(el.querySelector("form")).toBeNull();
    expect(el.textContent).toContain(copy.rsvp.closedLead);
  });

  it("limity długości pól zgodne z serwerem", () => {
    mount(apiWith(vi.fn()));
    pick("att-p1", "yes");
    expect(el.querySelector<HTMLInputElement>('input[name="companion"]')!.maxLength).toBe(100);
    expect(el.querySelector<HTMLTextAreaElement>("textarea[name=notes]")!.maxLength).toBe(2000);
  });
});

describe("mountRsvp — teksty dla pary, jednej osoby i osoby towarzyszącej", () => {
  const one = [{ id: "p1", name: "Ewa" }];
  const lead = () => el.querySelector("header p")!.textContent;
  const title = () => el.querySelector("h2")!.textContent;
  const companionLabel = () => el.querySelector('[name="companion-check"]')!.closest("label")!.textContent;
  const attend = () => {
    pick("att-p1", "yes");
    if (el.querySelector('input[name="att-p2"]')) pick("att-p2", "yes");
  };

  it("para bez osoby towarzyszącej: nagłówek nie wspomina o osobie towarzyszącej", () => {
    mount(apiWith(vi.fn()), inv({ plusOne: false }));
    expect(title()).toBe(copy.rsvp.title);
    expect(lead()).toBe(copy.rsvp.lead);
    expect(lead()).not.toMatch(/towarzysz/);
  });
  it("para z osobą towarzyszącą: osobny nagłówek i „Przychodzimy z osobą towarzyszącą”", () => {
    mount(apiWith(vi.fn()), inv({ plusOne: true }));
    expect(lead()).toBe(copy.rsvp.leadPlusOne);
    attend();
    expect(companionLabel()).toBe(copy.rsvp.companionCheck);
    expect(copy.rsvp.companionCheck).toBe("Przychodzimy z osobą towarzyszącą");
  });
  it("jedna osoba z osobą towarzyszącą: zwracamy się do niej w liczbie pojedynczej", () => {
    mount(apiWith(vi.fn()), inv({ people: one, plusOne: true }));
    expect(title()).toBe(copy.rsvp.titleSingle);
    expect(lead()).toBe(copy.rsvp.leadSinglePlusOne);
    attend();
    expect(companionLabel()).toBe(copy.rsvp.companionCheckSingle);
    expect(el.textContent).toContain(copy.rsvp.busQuestion); // autobus dla dwojga: „Pojedziecie”
  });
  it("jedna osoba bez osoby towarzyszącej: „Nie, dojadę samodzielnie” (bez „sam(a)”)", () => {
    mount(apiWith(vi.fn()), inv({ people: one, plusOne: false }));
    expect(lead()).toBe(copy.rsvp.leadSingle);
    attend();
    expect(el.textContent).toContain("Nie, dojadę samodzielnie");
    expect(el.textContent).not.toContain("sam(a)");
  });
  it("podziękowanie: „Wasza odpowiedź” dla pary, „Twoja odpowiedź” dla jednej osoby", async () => {
    const ok = vi.fn(async () => ({ ok: true as const, submittedAt: "x" }));
    mount(apiWith(ok), inv({ plusOne: false, bus: false, lodging: false }));
    pick("att-p1", "yes");
    pick("att-p2", "no");
    submitBtn().click();
    await flush();
    expect(el.textContent).toContain(copy.rsvp.thanksLead);
    expect(copy.rsvp.thanksLead).toMatch(/^Wasza odpowiedź/);
    mount(apiWith(ok), inv({ people: one, plusOne: false, bus: false, lodging: false }));
    pick("att-p1", "yes");
    submitBtn().click();
    await flush();
    expect(el.textContent).toContain(copy.rsvp.thanksLeadSingle);
  });
});

describe("mountRsvp — poprawiny (osobno dla każdej osoby)", () => {
  const ok = () => vi.fn(async (_c: string, _r: RsvpResponse) => ({ ok: true as const, submittedAt: "x" }));
  const mountAp = (submit: Api["submitRsvp"], o: Partial<Invitation> = {}) =>
    mountRsvp(el, {
      invitation: inv({ afterParty: true, bus: false, lodging: false, ...o }),
      api: apiWith(submit),
      stops: [],
      deadline: null,
      now: new Date("2028-01-01T10:00:00Z"),
      contact,
      date: "2028-08-18",
    });

  it("bez flagi nie pytamy", () => {
    mount(apiWith(vi.fn()));
    expect(el.querySelector('input[name="ap-p1"]')).toBeNull();
    expect(el.textContent).not.toContain(copy.rsvp.weddingDay("18.08"));
  });

  it("pytanie przy każdej osobie od początku; nie na wesele, tak na poprawiny; podsumowanie z imionami", async () => {
    const submit = ok();
    mountAp(submit);
    expect(el.textContent).toContain(copy.rsvp.weddingDay("18.08"));
    expect(el.textContent).toContain(copy.rsvp.afterPartyDay("19.08"));
    const apP1 = radio("ap-p1", "yes");
    expect(apP1.closest("[hidden]")).toBeNull();
    submitBtn().click();
    await flush();
    expect(submit).not.toHaveBeenCalled();
    expect(el.textContent).toContain(copy.rsvp.errAfterParty("Anna"));
    expect(el.textContent).toContain(copy.rsvp.errAfterParty("Marek"));

    pick("att-p1", "no");
    pick("att-p2", "no");
    pick("ap-p1", "yes");
    pick("ap-p2", "no");
    submitBtn().click();
    await flush();
    expect(submit.mock.calls[0][1].afterParty).toEqual({ wanted: true, persons: 1, who: { p1: true, p2: false } });
    expect(el.textContent).toContain(copy.rsvp.afterPartySummary(["Anna"]));
  });

  it("osoba towarzysząca dostaje pytanie o poprawiny po zaznaczeniu", async () => {
    const submit = ok();
    mountAp(submit);
    pick("att-p1", "yes");
    pick("att-p2", "no");
    pick("ap-p1", "yes");
    pick("ap-p2", "no");
    const check = el.querySelector<HTMLInputElement>('input[name="companion-check"]')!;
    check.checked = true;
    check.dispatchEvent(new Event("change", { bubbles: true }));
    const name = el.querySelector<HTMLInputElement>('input[name="companion"]')!;
    name.value = "Ola";
    name.dispatchEvent(new Event("input", { bubbles: true }));
    expect(radio("ap-+1", "yes").closest("[hidden]")).toBeNull();
    submitBtn().click();
    await flush();
    expect(submit).not.toHaveBeenCalled();
    expect(el.textContent).toContain(copy.rsvp.errAfterPartyCompanion);
    pick("ap-+1", "yes");
    submitBtn().click();
    await flush();
    expect(submit.mock.calls[0][1].afterParty).toEqual({ wanted: true, persons: 2, who: { p1: true, p2: false, "+1": true } });
    expect(el.textContent).toContain(copy.rsvp.afterPartySummary(["Anna", "Ola"]));
  });

  it("zapisana odpowiedź zaznacza kafelki poprawin", () => {
    const response: RsvpResponse = { attendance: { p1: true, p2: false }, companion: null, bus: null, lodging: null, notes: "",
      afterParty: { wanted: true, persons: 1, who: { p1: false, p2: true } } };
    mountAp(vi.fn(), { response });
    expect(radio("ap-p1", "no").checked).toBe(true);
    expect(radio("ap-p2", "yes").checked).toBe(true);
  });
});

describe("przystanki z panelu", () => {
  it("opcja z godziną ma etykietę „14:00 — nazwa”, a wartością jest nazwa", () => {
    mount(apiWith(vi.fn()), inv(), { stops: [{ name: "Wrocław", time: "14:00" }, { name: "Kąty", time: null }] });
    pick("bus", "yes");
    const opts = [...el.querySelectorAll<HTMLOptionElement>('select[name="bus-stop"] option')].slice(1);
    expect(opts.map((o) => [o.textContent, o.value])).toEqual([["14:00 — Wrocław", "Wrocław"], ["Kąty", "Kąty"]]);
  });
  it("zapisany przystanek, którego nie ma już na liście → pusty wybór i błąd przy wysłaniu", async () => {
    const submit = vi.fn();
    const response: RsvpResponse = { attendance: { p1: true, p2: false }, companion: null,
      bus: { wanted: true, seats: 1, stop: "Usunięty" }, lodging: { wanted: false, persons: 0, notes: "" }, notes: "" };
    mount(apiWith(submit), inv({ response }), { stops: [{ name: "Wrocław", time: null }] });
    const change = [...el.querySelectorAll("button")].find((b) => b.textContent === "Zmień odpowiedź");
    change?.click();
    expect(el.querySelector<HTMLSelectElement>('select[name="bus-stop"]')!.value).toBe("");
    submitBtn().click();
    await flush();
    expect(submit).not.toHaveBeenCalled();
    expect(el.textContent).toContain("Wybierz przystanek");
  });
});

describe("przystanki zmienione w trakcie", () => {
  const saved = (stop: string): RsvpResponse => ({ attendance: { p1: true, p2: false }, companion: null,
    bus: { wanted: true, seats: 1, stop }, lodging: { wanted: false, persons: 0, notes: "" }, notes: "" });
  const change = () => [...el.querySelectorAll("button")].find((b) => b.textContent === "Zmień odpowiedź")?.click();
  it("serwer odrzuca przystanek (usunięty w panelu) → prośba o odświeżenie, nie „spróbuj za chwilę”", async () => {
    const submit = vi.fn(async () => { throw new ApiError("server", "Wybierz przystanek z listy"); });
    mount(apiWith(submit), inv({ response: saved("Oleśnica") }));
    change();
    submitBtn().click();
    await flush();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain(copy.rsvp.stopsChanged);
    expect(el.textContent).not.toContain(copy.sendRejected);
  });
  it("pusta lista przystanków: zapisany wcześniej przystanek nie jest wysyłany", async () => {
    const submit = vi.fn(async (_c: string, _r: RsvpResponse) => ({ ok: true as const, submittedAt: "x" }));
    mount(apiWith(submit), inv({ response: saved("Dworzec") }), { stops: [] });
    change();
    submitBtn().click();
    await flush();
    expect(submit.mock.calls[0][1].bus).toEqual({ wanted: true, seats: 1, stop: null });
  });
});
