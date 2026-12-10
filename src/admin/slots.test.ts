import { describe, it, expect } from "vitest";
import { addPersonSlot, removePersonSlot, slotHasAnswer } from "./slots";

describe("sloty osób", () => {
  it("addPersonSlot zwraca pierwszy pusty indeks albo -1", () => {
    expect(addPersonSlot(["A", "", "C", "", "", "", "", ""])).toBe(1);
    expect(addPersonSlot(["A", "B", "C", "D", "E", "F", "G", "H"])).toBe(-1);
    expect(addPersonSlot(["A", " ", "C", "", "", "", "", ""])).toBe(1);
  });
  it("removePersonSlot czyści slot i nie przesuwa", () => {
    const s = ["A", "B", "C", "", "", "", "", ""];
    expect(removePersonSlot(s, 1)).toEqual(["A", "", "C", "", "", "", "", ""]);
    expect(s[1]).toBe("B");
  });
  it("addPersonSlot z odpowiedzią omija sloty, które miały odpowiedź", () => {
    const att = { p1: true, p2: true, p3: false };
    expect(addPersonSlot(["A", "", "C", "", "", "", "", ""], att)).toBe(3);
    // wszystkie puste sloty miały odpowiedź -> zapas: pierwszy pusty
    const all = { p1: true, p2: true, p3: true, p4: true, p5: true, p6: true, p7: true, p8: true };
    expect(addPersonSlot(["A", "", "C", "D", "E", "F", "G", "H"], all)).toBe(1);
    expect(slotHasAnswer(1, all)).toBe(true);
    expect(slotHasAnswer(1, { p1: true })).toBe(false);
    expect(slotHasAnswer(1, null)).toBe(false);
  });
});
