import { h, fmtDate } from "../dom";
import { t } from "../copy";
import type { AdminInvitation, HistoryEntry } from "../types";
import type { RsvpResponse } from "../../api/types";
import { NO_STOP } from "../summary";

/** Szczegóły jednej odpowiedzi; osoby wg slotów (p1…p8 ↔ slots[0…7]). */
export function describeResponse(slots: string[], r: RsvpResponse): HTMLElement {
  const c = t.responses;
  const people = slots.flatMap((name, i) => {
    if (!name.trim()) return [];
    const v = r.attendance[`p${i + 1}`];
    const label = v === true ? c.attending : v === false ? c.notAttending : c.unknown;
    return [h("li", { class: v === true ? "adm-yes" : v === false ? "adm-no" : "" }, `${name} — ${label}`)];
  });
  return h("div", { class: "adm-resp" },
    h("ul", { class: "adm-list adm-list--tight" }, ...people),
    r.companion ? h("p", {}, `${c.companion}: ${r.companion}`) : null,
    r.bus ? h("p", {}, r.bus.wanted ? c.bus(r.bus.seats, r.bus.label || r.bus.stop || NO_STOP) : c.noBus) : null,
    r.busBack ? h("p", {}, r.busBack.wanted ? c.busBack(r.busBack.seats, r.busBack.label || NO_STOP) : c.noBusBack) : null,
    r.lodging ? h("p", {}, r.lodging.wanted ? `${c.lodging(r.lodging.persons)}${r.lodging.notes ? ` (${r.lodging.notes})` : ""}` : c.noLodging) : null,
    r.notes.trim() ? h("p", { class: "adm-quote" }, `${c.notes}: ${r.notes}`) : null);
}

export function renderResponses(invs: AdminInvitation[]): HTMLElement {
  const answered = invs
    .filter((i) => i.response)
    .sort((a, b) => (b.respondedAt ?? "").localeCompare(a.respondedAt ?? ""));
  return h("div", { class: "adm-view" },
    h("h2", { class: "adm-h2" }, t.responses.heading),
    answered.length === 0
      ? h("p", { class: "adm-muted" }, t.responses.empty)
      : h("div", { class: "adm-stack" }, ...answered.map((i) =>
          h("article", { class: "adm-card" },
            h("h3", { class: "adm-h3" }, i.envelopeName),
            h("p", { class: "adm-muted" }, fmtDate(i.respondedAt)),
            describeResponse(i.slots, i.response!)))));
}

export function renderHistory(inv: AdminInvitation, entries: HistoryEntry[]): HTMLElement {
  return h("div", { class: "adm-history" },
    h("h2", { class: "adm-h2" }, t.responses.historyTitle(inv.envelopeName)),
    entries.length === 0
      ? h("p", { class: "adm-muted" }, t.responses.historyEmpty)
      : h("div", { class: "adm-stack" }, ...entries.map((e, i) =>
          h("article", { class: "adm-card adm-card--flat" },
            h("p", { class: "adm-muted" }, [fmtDate(e.submittedAt), i === 0 ? t.responses.current : "",
              e.response.movedBy === "panel" ? t.responses.movedByPanel : ""].filter(Boolean).join(" ")),
            describeResponse(inv.slots, e.response)))));
}
