import { describe, expect, it } from "vitest";
import { describeResponse, renderHistory } from "./responses";
import { t } from "../copy";
import type { AdminInvitation } from "../types";
import type { RsvpResponse } from "../../api/types";

const slots = ["Anna", "", "", "", "", "", "", ""];
const resp = (o: Partial<RsvpResponse> = {}): RsvpResponse => ({
  attendance: { p1: true }, companion: null, lodging: null, notes: "",
  bus: { wanted: true, seats: 2, course: "d1", stop: "w", label: "14:00 · Wrocław" },
  busBack: { wanted: true, seats: 2, course: "r1", stop: "rk", label: "Kurs 01:00 · Kąty" }, ...o,
});

describe("describeResponse — kursy", () => {
  it("dojazd z etykietą i powrót", () => {
    const text = describeResponse(slots, resp()).textContent;
    expect(text).toContain(t.responses.bus(2, "14:00 · Wrocław"));
    expect(text).toContain(t.responses.busBack(2, "Kurs 01:00 · Kąty"));
    expect(describeResponse(slots, resp({ busBack: { wanted: false, seats: 0, course: null, stop: null } })).textContent).toContain(t.responses.noBusBack);
  });
  it("historia: dopisek przy zmianie w panelu", () => {
    const inv = { envelopeName: "Anna", slots } as unknown as AdminInvitation;
    const el = renderHistory(inv, [{ submittedAt: "2027-05-01T10:00:00Z", response: { ...resp(), movedBy: "panel" } }]);
    expect(el.textContent).toContain(t.responses.movedByPanel);
  });
});
