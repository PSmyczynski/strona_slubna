import { h, fmtDate } from "../dom";
import { t, nPersons, nSeats, nInvitations } from "../copy";
import type { AdminInvitation } from "../types";
import { personCount } from "../summary";
import type { Summary } from "../summary";

const tile = (label: string, value: string | number, detail?: string) =>
  h("div", { class: "adm-tile" },
    h("div", { class: "adm-tile__value" }, String(value)),
    h("div", { class: "adm-tile__label" }, label),
    detail ? h("div", { class: "adm-tile__detail" }, detail) : null);

const section = (title: string, ...body: (Node | null)[]) =>
  h("section", { class: "adm-card" }, h("h2", { class: "adm-h2" }, title), ...body);

const list = (items: Node[]) => (items.length ? h("ul", { class: "adm-list" }, ...items) : h("p", { class: "adm-muted" }, t.summary.none));

export function renderSummary(s: Summary, invs: AdminInvitation[], generatedAt: string): HTMLElement {
  const pending = invs.filter((i) => !i.response);
  const c = t.summary;
  // poprawiny tylko, gdy ktoś jest na nie zaproszony (albo zapisał się, zanim zdjęto flagę)
  const after = invs.some((i) => i.afterParty) || s.afterParty.total > 0;
  return h("div", { class: "adm-view" },
    h("p", { class: "adm-muted" }, c.generated(fmtDate(generatedAt || new Date().toISOString())), " · ", c.lastResponse(s.lastResponseAt ? fmtDate(s.lastResponseAt) : null)),
    h("div", { class: "adm-tiles" },
      tile(c.tiles.invitations, s.invitations, s.plusOneAllowed ? c.plusOneIn(s.plusOneAllowed) : undefined),
      tile(c.tiles.invited, s.invitedPersons),
      tile(c.tiles.attending, s.totalAttending, c.attendingDetail(s.attending, s.companions)),
      tile(c.tiles.declined, s.declined),
      tile(c.tiles.pending, s.pendingPersons, nInvitations(s.pendingInvitations)),
      s.undeclaredPersons > 0 ? tile(c.tiles.undeclared, s.undeclaredPersons, nInvitations(s.undeclaredInvitations)) : null,
      tile(c.tiles.bus, s.bus.total),
      s.bus.back > 0 ? tile(c.tiles.busBack, s.bus.back) : null,
      tile(c.tiles.lodging, s.lodging.total),
      after ? tile(c.tiles.afterParty, s.afterParty.total) : null),
    h("div", { class: "adm-columns" },
      section(c.pendingHeading, list(pending.map((i) =>
        h("li", {}, h("strong", {}, i.envelopeName), ` · ${nPersons(personCount(i))}`)))),
      section(c.busHeading, list(s.bus.byStop.map((b) =>
        h("li", {}, h("strong", {}, `${b.stop}: ${nSeats(b.seats)}`), h("br"), h("span", { class: "adm-muted" }, b.who.join(", ")))))),
      section(c.lodgingHeading, list(s.lodging.list.map((l) =>
        h("li", {}, h("strong", {}, `${l.envelopeName} — ${nPersons(l.persons)}`),
          l.notes ? h("br") : null, l.notes ? h("span", { class: "adm-muted" }, l.notes) : null)))),
      after ? section(c.afterPartyHeading, list(s.afterParty.list.map((l) =>
        h("li", {}, h("strong", {}, `${l.envelopeName} — ${nPersons(l.persons)}`),
          l.names ? h("br") : null, l.names ? h("span", { class: "adm-muted" }, l.names.join(", ")) : null)))) : null,
      section(c.remarksHeading, list(s.remarks.map((r) =>
        h("li", {}, h("strong", {}, r.envelopeName), h("br"), r.text))))));
}
