import { describe, expect, it } from "vitest";
import { renderReport } from "./report";
import type { AdminInvitation } from "../types";

const inv: AdminInvitation[] = [
  { code: "A", envelopeName: "<b>Kochani</b>", slots: ["Anna", "", "", "", "", "", "", ""], plusOne: false, bus: true, lodging: true, notes: "",
    respondedAt: "2027-03-14T18:20:00Z", response: { attendance: { p1: true }, companion: null, bus: { wanted: true, seats: 2, stop: "Oleśnica" },
      lodging: { wanted: true, persons: 1, notes: "n" }, notes: "<img src=x onerror=alert(1)>" } },
  { code: "B", envelopeName: "Drodzy", slots: ["Ewa", "", "", "", "", "", "", ""], plusOne: false, bus: false, lodging: false, notes: "", respondedAt: null, response: null },
];

describe("renderReport", () => {
  it("nagłówek z konfiguracji, sekcje i brak wstrzykiwania HTML", () => {
    const root = document.createElement("div");
    renderReport(root, inv, new Date("2028-01-02T10:00:00Z"));
    expect(root.querySelector("h1")?.textContent).toContain("Natalia");
    expect(root.querySelector("h1")?.textContent).toContain("18.08.2028");
    expect(root.textContent).toContain("Oleśnica");
    expect(root.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(root.querySelector("img")).toBeNull();
    expect(root.querySelector("b")).toBeNull();
    expect(root.textContent).toContain("stan na");
  });
});
