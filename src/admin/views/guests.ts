import { h, fold } from "../dom";
import { t } from "../copy";
import type { AdminInvitation } from "../types";
import { invitationStatus, personCount } from "../summary";
import type { InvitationStatus } from "../summary";
import { config } from "../../config";
import { inviteLink, siteBase } from "../links";

export type GuestFilter = "all" | InvitationStatus;

/** Adres strony do linków i kodów QR: siteUrl z konfiguracji, a bez niego adres, pod którym otwarto panel. */
export const currentSite = () => siteBase(config.siteUrl, { origin: location.origin, hostname: location.hostname, basePath: import.meta.env.BASE_URL });

/** Link do zaproszenia. */
export function inviteLinkFor(code: string): string {
  return inviteLink(currentSite().base, code);
}

export function filterInvitations(invs: AdminInvitation[], query: string, filter: GuestFilter): AdminInvitation[] {
  const q = fold(query.trim());
  return invs.filter((i) => {
    if (filter !== "all" && invitationStatus(i) !== filter) return false;
    if (!q) return true;
    return fold([i.envelopeName, ...i.slots].join(" ")).includes(q);
  });
}

export interface GuestsActions {
  onAdd(): void;
  onEdit(i: AdminInvitation): void;
  onCopy(i: AdminInvitation): void;
  onQr(i: AdminInvitation): void;
  onZip(): void;
  onTableQr(): void;
  /** kod wydarzenia (QR na stoły); null = brak */
  hasEventCode: boolean;
  /** adres strony jest lokalny => ostrzeżenia, pobieranie kodów zablokowane */
  local: boolean;
  zipBusy?: boolean;
  onHistory(i: AdminInvitation): void;
  onRemove(i: AdminInvitation): void;
  isDeleting?(code: string): boolean;
}

export interface GuestsState { query: string; filter: GuestFilter }

export function renderGuests(invs: AdminInvitation[], state: GuestsState, a: GuestsActions): HTMLElement {
  const c = t.guests;
  const listHost = h("div", { class: "adm-guestlist" });
  const count = h("p", { class: "adm-muted", role: "status" });

  const paint = () => {
    const shown = filterInvitations(invs, state.query, state.filter);
    count.textContent = c.count(shown.length, invs.length);
    listHost.replaceChildren(
      ...(shown.length === 0
        ? [h("p", { class: "adm-muted" }, c.empty)]
        : shown.map((i) => guestRow(i, a))));
  };

  const search = h("input", { type: "search", class: "adm-input", id: "g-search", placeholder: c.search, "aria-label": c.search, autocomplete: "off" });
  search.value = state.query;
  search.addEventListener("input", () => { state.query = search.value; paint(); });

  const filters = h("div", { class: "adm-chips", role: "group", "aria-label": c.filterLabel });
  (["all", "pending", "yes", "no"] as GuestFilter[]).forEach((f) => {
    const b = h("button", { type: "button", class: "adm-chip", "aria-pressed": String(state.filter === f), "data-filter": f }, c.filters[f]);
    b.addEventListener("click", () => {
      state.filter = f;
      filters.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      paint();
    });
    filters.append(b);
  });

  paint();
  return h("div", { class: "adm-view" },
    h("div", { class: "adm-toolbar" }, search, h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: a.onAdd }, c.add)),
    filters,
    h("div", { class: "adm-qrbar" },
      h("button", { type: "button", class: "adm-btn adm-btn--small", "data-act": "zip", disabled: a.local || !!a.zipBusy || invs.length === 0, onclick: a.onZip }, c.zipAll),
      h("button", { type: "button", class: "adm-btn adm-btn--small", "data-act": "table-qr", disabled: !a.hasEventCode, onclick: a.onTableQr }, c.tableQr)),
    a.local ? h("p", { class: "adm-warning" }, t.qr.localBlocked) : null,
    count, listHost);
}

function guestRow(i: AdminInvitation, a: GuestsActions): HTMLElement {
  const c = t.guests;
  const st = invitationStatus(i);
  const act = (label: string, fn: () => void, cls = "", disabled = false) =>
    h("button", { type: "button", class: `adm-btn adm-btn--small ${cls}`.trim(), disabled, onclick: fn }, label);
  return h("article", { class: "adm-guest", "data-code": i.code },
    h("div", { class: "adm-guest__head" },
      h("h3", { class: "adm-guest__name" }, i.envelopeName),
      h("span", { class: `adm-status adm-status--${st}` }, c.status[st])),
    h("p", { class: "adm-guest__meta" },
      [c.persons(personCount(i)), i.plusOne ? c.badges.plusOne : "", i.bus ? c.badges.bus : "", i.lodging ? c.badges.lodging : "", i.afterParty ? c.badges.afterParty : ""]
        .filter(Boolean).join(" · "),
      h("span", { class: "adm-code" }, ` ${i.code}`)),
    h("div", { class: "adm-guest__actions" },
      act(c.actions.edit, () => a.onEdit(i)), act(c.actions.copy, () => a.onCopy(i)), act(c.actions.qr, () => a.onQr(i)),
      act(c.actions.history, () => a.onHistory(i)), act(c.actions.remove, () => a.onRemove(i), "adm-btn--danger-text", !!a.isDeleting?.(i.code))));
}
