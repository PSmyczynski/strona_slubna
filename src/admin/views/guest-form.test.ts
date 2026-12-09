import { describe, it, expect, vi } from "vitest";
import { renderGuestForm } from "./guest-form";
import { AdminError } from "../types";
import type { AdminInvitation } from "../api";

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const inv = (over: Partial<AdminInvitation> = {}): AdminInvitation => ({
  code: "K7M2PQX", envelopeName: "Rodzina", slots: slots("Anna", "Bartek", "Celina"), plusOne: false, bus: false,
  lodging: false, notes: "", response: null, respondedAt: null, ...over });

const resp = { attendance: { p1: true, p2: false, p3: true }, companion: null, bus: null, lodging: null, notes: "" };
const submit = (f: HTMLFormElement) => f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("formularz zaproszenia", () => {
  it("(Review Focus 8) zaproszenie Z odpowiedzią: usunięcie osoby 2 z 3 zostawia osobę 3 w p3, a nowa osoba trafia do p4", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const f = renderGuestForm({ invitation: inv({ response: resp }), onSave, onCancel: () => {} });
    f.querySelector<HTMLButtonElement>('[data-remove="1"]')!.click();
    f.querySelector<HTMLButtonElement>("[data-add-person]")!.click();
    expect(f.querySelector("[role=alert]")!.textContent).toBe("");
    f.querySelector<HTMLInputElement>('[name="slot3"]')!.value = "Nowy";
    submit(f);
    await tick();
    const input = onSave.mock.calls[0][0];
    expect(input.slots).toEqual(["Anna", "", "Celina", "Nowy", "", "", "", ""]);
    expect(input.code).toBe("K7M2PQX");
  });
  it("usunięcie osoby 2 (bez odpowiedzi) wysyła pusty slot 2 bez przesunięcia", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const f = renderGuestForm({ invitation: inv(), onSave, onCancel: () => {} });
    f.querySelector<HTMLButtonElement>('[data-remove="1"]')!.click();
    submit(f);
    await tick();
    expect(onSave.mock.calls[0][0].slots).toEqual(["Anna", "", "Celina", "", "", "", "", ""]);
  });
  it("zapas: gdy każdy pusty slot miał odpowiedź, pokazuje ostrzeżenie o ponownym RSVP", () => {
    const all = { attendance: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`p${i + 1}`, true])), companion: null, bus: null, lodging: null, notes: "" };
    const f = renderGuestForm({ invitation: inv({ slots: ["A", "", "C", "D", "E", "F", "G", "H"], response: all }), onSave: vi.fn(), onCancel: () => {} });
    f.querySelector<HTMLButtonElement>("[data-add-person]")!.click();
    expect(f.querySelector("[role=alert]")!.textContent).toMatch(/ponown/i);
  });
  it("pusta nazwa na kopercie blokuje zapis z komunikatem", async () => {
    const onSave = vi.fn();
    const f = renderGuestForm({ invitation: inv({ envelopeName: "" }), onSave, onCancel: () => {} });
    submit(f);
    await tick();
    expect(onSave).not.toHaveBeenCalled();
    expect(f.querySelector("[role=alert]")!.textContent).toMatch(/nazw/i);
  });
  it("brak osób blokuje zapis", async () => {
    const onSave = vi.fn();
    const f = renderGuestForm({ invitation: null, onSave, onCancel: () => {} });
    f.querySelector<HTMLInputElement>("[name=envelopeName]")!.value = "Ktoś";
    submit(f);
    await tick();
    expect(onSave).not.toHaveBeenCalled();
    expect(f.querySelector("[role=alert]")!.textContent).toMatch(/osob/i);
  });
  it("edycja zaproszenia z odpowiedzią pokazuje ostrzeżenie; bez odpowiedzi nie", () => {
    const resp = { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "" };
    const w = renderGuestForm({ invitation: inv({ response: resp }), onSave: vi.fn(), onCancel: () => {} });
    expect(w.querySelector("[data-warning]")).not.toBeNull();
    const n = renderGuestForm({ invitation: inv(), onSave: vi.fn(), onCancel: () => {} });
    expect(n.querySelector("[data-warning]")).toBeNull();
  });
  it("Dodaj osobę wypełnia pierwszy pusty slot (fokus)", () => {
    const f = renderGuestForm({ invitation: inv({ slots: slots("A", "", "C") }), onSave: vi.fn(), onCancel: () => {} });
    document.body.append(f);
    f.querySelector<HTMLButtonElement>("[data-add-person]")!.click();
    expect(document.activeElement).toBe(f.querySelector('[name="slot1"]'));
    f.remove();
  });
  it("błąd zapisu (AdminError) pokazuje komunikat", async () => {
    const f = renderGuestForm({ invitation: inv(), onSave: vi.fn().mockRejectedValue(new AdminError("invalid", "Serwer odmówił")), onCancel: () => {} });
    submit(f);
    await tick();
    expect(f.querySelector("[role=alert]")!.textContent).toContain("Serwer odmówił");
  });
  it("surowe kody błędów nie trafiają do użytkownika", async () => {
    const f = renderGuestForm({ invitation: inv(), onSave: vi.fn().mockRejectedValue(new AdminError("server", "HTTP 502")), onCancel: () => {} });
    submit(f);
    await tick();
    expect(f.querySelector("[role=alert]")!.textContent).toBe("Spróbuj ponownie za chwilę");
  });
  it("przełącznik Poprawiny: stan z zaproszenia i zapis afterParty", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const f = renderGuestForm({ invitation: inv({ afterParty: true }), onSave, onCancel: () => {} });
    const box = f.querySelector<HTMLInputElement>("#gf-after")!;
    expect(box.checked).toBe(true);
    expect(f.textContent).toContain("Poprawiny");
    box.checked = false;
    submit(f);
    await tick();
    expect(onSave.mock.calls[0][0].afterParty).toBe(false);
  });
});
