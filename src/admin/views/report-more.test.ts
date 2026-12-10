import { describe, expect, it, vi, beforeEach } from "vitest";
import type { AdminInvitation } from "../types";

const blobs: { blob: Blob; name: string }[] = [];
vi.mock("../download", () => ({ downloadBlob: (blob: Blob, name: string) => { blobs.push({ blob, name }); } }));
import { renderReport } from "./report";

const mk = (code: string, name: string, slots: string[], response: AdminInvitation["response"]): AdminInvitation => ({
  code, envelopeName: name, slots: [...slots, ...Array(8 - slots.length).fill("")], plusOne: false, bus: false, lodging: false, notes: "",
  respondedAt: response ? "2027-03-01T10:00:00Z" : null, response });
const bus = (stop: string, seats: number) => ({ wanted: true, seats, stop });
const A = mk("AAAAAAA", "Anna", ["Anna", "Marek"], { attendance: { p1: true, p2: true }, companion: null, bus: bus("Oleśnica", 2), lodging: { wanted: true, persons: 2, notes: "" }, notes: "" });
const B = mk("BBBBBBB", "Basia", ["Basia"], { attendance: { p1: true }, companion: null, bus: bus("Oleśnica", 3), lodging: { wanted: true, persons: 4, notes: "" }, notes: "" });
const C = mk("CCCCCCC", "Zielińscy", ["Zofia", "Jan", "Ola"], null);
const D = mk("DDDDDDD", "Dorota", ["Dorota"], null);
const NOW = new Date("2028-02-03T23:30:00Z"); // w Warszawie już 4 lutego
const readBlob = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsText(b); });
const text = (root: HTMLElement) => root.textContent ?? "";
beforeEach(() => { blobs.length = 0; });

describe("renderReport — zawartość", () => {
  it("autobus: sumy per przystanek, nocleg razem, polskie liczby w „Bez odpowiedzi”", () => {
    const root = document.createElement("div");
    renderReport(root, [A, B, C], NOW);
    expect(text(root)).toContain("Oleśnica: 5 miejsc");
    expect(text(root)).toContain("Razem: 5 miejsc");
    expect(text(root)).toContain("Razem: 6 osób");
    expect(text(root)).toContain("Bez odpowiedzi: 1 zaproszenie, 3 osoby");
    renderReport(root, [A, C, D], NOW);
    expect(text(root)).toContain("Bez odpowiedzi: 2 zaproszenia, 4 osoby");
  });
  it("usunięte zaproszenie nie występuje w raporcie", () => {
    const root = document.createElement("div");
    renderReport(root, [A, C], NOW);
    expect(text(root)).not.toContain("Basia");
    expect(text(root)).not.toContain("Oleśnica: 5");
  });
});

describe("renderReport — CSV", () => {
  const click = (root: HTMLElement) => root.querySelector<HTMLButtonElement>("button[data-act=csv]")!.click();
  it("adres lokalny: ostrzeżenie, pusta kolumna Link; nazwa pliku z bieżącej daty (Warszawa)", async () => {
    const root = document.createElement("div"), notify = vi.fn();
    renderReport(root, [A], new Date("2020-01-01T00:00:00Z"), { base: "http://localhost:5173", local: true, now: () => NOW, notify });
    expect(root.querySelector("[data-local]")).not.toBeNull();
    click(root);
    expect(blobs[0].name).toBe("goscie-2028-02-04.csv");
    const csv = await readBlob(blobs[0].blob);
    expect(csv).not.toContain("localhost");
    expect(csv.split("\r\n")[1].endsWith(";")).toBe(true);
    expect(notify).toHaveBeenCalledWith("Plik CSV pobrany");
  });
  it("adres publiczny: link w CSV, bez ostrzeżenia", async () => {
    const root = document.createElement("div");
    renderReport(root, [A], NOW, { base: "https://x.pl", local: false });
    expect(root.querySelector("[data-local]")).toBeNull();
    click(root);
    expect(await readBlob(blobs[0].blob)).toContain("https://x.pl/?z=AAAAAAA");
  });
});

describe("raport: bez deklaracji", () => {
  it("pokazuje liczbę osób dopisanych po odpowiedzi", () => {
    const inv = { code: "EEEEEEE", envelopeName: "Dodani", slots: ["Ala", "Bob", "Cyryl", "", "", "", "", ""], plusOne: false, bus: false, lodging: false, notes: "", respondedAt: "2027-02-02T10:00:00Z",
      response: { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "", submittedAt: "2027-02-02T10:00:00Z" } };
    const root = document.createElement("div");
    renderReport(root, [inv], new Date("2027-03-01T10:00:00Z"));
    expect(root.textContent).toContain("Bez deklaracji (dopisani po odpowiedzi): 2 osoby, 1 zaproszenie");
  });
});

describe("raport: poprawiny", () => {
  it("liczba osób i lista zaproszeń na poprawiny — tylko gdy któreś zaproszenie ma flagę", () => {
    const P = { ...mk("PPPPPPP", "Pola", ["Pola"], { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "",
      afterParty: { wanted: true, persons: 2 } }), afterParty: true };
    const root = document.createElement("div");
    renderReport(root, [P, C], NOW);
    expect(text(root)).toContain("Poprawiny");
    expect(text(root)).toContain("Pola — 2 osoby");
    const W = { ...mk("WWWWWWW", "Wiśniewscy", ["Iza", "Piotr"], { attendance: { p1: false, p2: true }, companion: null, bus: null, lodging: null,
      notes: "", afterParty: { wanted: true, persons: 1, who: { p1: true, p2: false } } }), afterParty: true };
    renderReport(root, [W], NOW);
    expect(text(root)).toContain("Wiśniewscy — 1 osoba — Iza");
    renderReport(root, [A, C], NOW);
    expect(text(root)).not.toContain("Poprawiny");
  });
});
