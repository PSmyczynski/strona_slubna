import "./admin.css";
import { h } from "./dom";
import { t, adminErrorText } from "./copy";
import { AdminError } from "./types";
import type { AdminApi, AdminInvitation } from "./types";
import { clearSession, loadSession, saveSession } from "./session";
import { summarize } from "./summary";
import { renderLogin } from "./views/login";
import { renderSummary } from "./views/summary";
import { renderGuests, inviteLinkFor, currentSite } from "./views/guests";
import type { GuestsState } from "./views/guests";
import { renderGuestForm } from "./views/guest-form";
import { renderHistory, renderResponses } from "./views/responses";
import { closeAllModals, confirmModal, openModal } from "./modal";
import { renderQrPanel } from "./views/qr";
import { renderReport } from "./views/report";
import { createHallView } from "./views/hall";
import { renderSettings } from "./views/settings";
import { createPlannerView } from "./views/planner";
import { createTransportView } from "./views/transport";
import { warsawDay } from "../lib/warsaw";
import { downloadBlob } from "./download";
import { eventLink, inviteLink } from "./links";
import { isValidEventCode } from "../entry/mode";
import { slug } from "./slug";
import "./report.css";

type View = "podsumowanie" | "goscie" | "odpowiedzi" | "raport" | "plan" | "transport" | "planer" | "ustawienia";
const VIEWS: { id: View; label: string }[] = [
  { id: "podsumowanie", label: t.nav.summary },
  { id: "goscie", label: t.nav.guests },
  { id: "odpowiedzi", label: t.nav.responses },
  { id: "raport", label: t.nav.report },
  { id: "plan", label: t.nav.plan },
  { id: "transport", label: t.nav.transport },
  { id: "planer", label: t.nav.planner },
  { id: "ustawienia", label: t.nav.settings },
];
const currentView = (): View => {
  const v = location.hash.replace(/^#/, "");
  return VIEWS.some((x) => x.id === v) ? (v as View) : "podsumowanie";
};

interface Data { invitations: AdminInvitation[]; eventCode: string | null; generatedAt: string }

/** Odpowiedź przyszła już po wylogowaniu/zmianie sesji — wynik odrzucamy po cichu. */
class StaleSession extends Error {}

export function mountAdmin(
  root: HTMLElement,
  opts: { api: AdminApi; now?: () => number; weddingDate?: string; transport?: { stops: string[]; destination: string | null; start: string | null } },
): void {
  const { api } = opts;
  const now = opts.now ?? (() => Date.now());
  let token: string | null = null;
  let data: Data | null = null;
  let generation = 0; // zwiększane przy każdym logowaniu/wylogowaniu
  const deleting = new Set<string>();
  let zipBusy = false;
  const guestsState: GuestsState = { query: "", filter: "all" };
  let onHash: (() => void) | null = null;
  // widoki z własnym stanem (niezapisany plan, wpisany link) — żyją do wylogowania, nie giną przy odświeżeniu listy
  let hallView: ReturnType<typeof createHallView> | null = null;
  let plannerView: ReturnType<typeof createPlannerView> | null = null;
  let transportView: ReturnType<typeof createTransportView> | null = null;
  let settingsView: HTMLElement | null = null;

  const setHashListener = (fn: (() => void) | null) => {
    if (onHash) window.removeEventListener("hashchange", onHash);
    onHash = fn;
    if (fn) window.addEventListener("hashchange", fn);
  };

  function showLogin(notice?: string) {
    generation++;
    closeAllModals();
    setHashListener(null);
    token = null;
    data = null;
    hallView = null;
    plannerView = null;
    transportView = null;
    settingsView = null;
    deleting.clear();
    root.replaceChildren(renderLogin({
      notice,
      login: async (password) => {
        const r = await api.login(password); // hasło dokładnie tak, jak wpisane (bez trim)
        saveSession(r.token, r.expiresAt);
        token = r.token;
        await boot();
      },
    }));
  }

  function logout(notice?: string) {
    clearSession();
    showLogin(notice);
  }

  /**
   * Każde wywołanie API z tokenem. unauthorized => czyścimy sesję i pokazujemy logowanie (wraz z zamknięciem okien).
   * Wynik, który wrócił po zmianie sesji (np. po „Wyloguj”), jest odrzucany jako StaleSession.
   */
  async function guard<T>(fn: (tok: string) => Promise<T>): Promise<T> {
    const g = generation;
    let result: T;
    try {
      result = await fn(token as string);
    } catch (e) {
      if (g !== generation) throw new StaleSession();
      if (e instanceof AdminError && e.kind === "unauthorized") logout(t.unauthorizedNotice);
      throw e;
    }
    if (g !== generation) throw new StaleSession();
    return result;
  }

  /** Błędy, których użytkownikowi nie pokazujemy (sesja już zakończona). */
  const quiet = (e: unknown) => e instanceof StaleSession || (e instanceof AdminError && e.kind === "unauthorized");

  async function boot() {
    const g = generation;
    root.replaceChildren(h("p", { class: "adm-loading", role: "status" }, t.loading));
    try {
      data = await guard((tok) => api.list(tok));
    } catch (e) {
      if (quiet(e) || g !== generation) return;
      root.replaceChildren(h("div", { class: "adm-login__card" },
        h("p", { class: "adm-error", role: "alert" }, t.loadError, " ", adminErrorText(e)),
        h("button", { class: "adm-btn adm-btn--primary", onclick: () => void boot() }, t.retry),
        h("button", { class: "adm-btn", onclick: () => logout() }, t.nav.logout)));
      return;
    }
    renderShell();
  }

  const toastEl = h("div", { class: "adm-toast", role: "status", "aria-live": "polite" });
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const toast = (msg: string) => {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2500);
  };

  const banner = h("div", { class: "adm-banner", role: "alert", hidden: true });
  const showBanner = () => {
    banner.replaceChildren(h("span", {}, t.refreshFailed), " ",
      h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => void refresh() }, t.refresh));
    banner.hidden = false;
  };

  /** Odświeżenie listy w tle: porażka nie blokuje pracy, tylko pokazuje komunikat z ponowieniem. */
  async function refresh() {
    try {
      data = await guard((tok) => api.list(tok));
      banner.hidden = true;
      paint();
    } catch (e) {
      if (!quiet(e)) showBanner();
    }
  }

  const main = h("main", { class: "adm-main", id: "adm-main", tabindex: "-1" });
  const nav = h("nav", { class: "adm-nav", "aria-label": t.nav.label });

  function paint() {
    if (!data) return;
    const view = currentView();
    nav.replaceChildren(...VIEWS.map((v) =>
      h("a", { href: `#${v.id}`, class: "adm-tab", "aria-current": v.id === view ? "page" : null }, v.label)));
    const inv = data.invitations;
    if (view === "podsumowanie") main.replaceChildren(renderSummary(summarize(inv), inv, data.generatedAt));
    else if (view === "odpowiedzi") main.replaceChildren(renderResponses(inv));
    else if (view === "raport") {
      const host = h("div");
      const at = new Date(data.generatedAt);
      renderReport(host, inv, Number.isNaN(at.getTime()) ? new Date(now()) : at, { base: currentSite().base, local: currentSite().local, notify: toast });
      main.replaceChildren(host);
    }
    else if (view === "plan") {
      hallView ??= createHallView({
        load: () => guard((tok) => api.hallGet(tok)),
        save: (doc) => guard((tok) => api.hallSave(tok, doc)),
        uploadImage: (base64) => guard((tok) => api.hallImage(tok, base64)),
        notify: toast,
      });
      hallView.update(inv);
      main.replaceChildren(hallView.el);
    }
    else if (view === "transport") {
      transportView ??= createTransportView({
        load: () => guard((tok) => api.transportGet(tok)),
        save: (doc) => guard((tok) => api.transportSave(tok, doc)),
        move: (m) => guard((tok) => api.busMove(tok, m)),
        reload: () => refresh(),
        newKey: () => guard((tok) => api.driverKeyNew(tok)),
        starterNames: opts.transport?.stops ?? [],
        destination: opts.transport?.destination ?? null,
        receptionName: opts.transport?.start ?? null,
        base: currentSite().base,
        onCopy: (url) => void copyLink(url),
        notify: toast,
      });
      transportView.update(inv);
      main.replaceChildren(transportView.el);
    }
    else if (view === "planer") {
      plannerView ??= createPlannerView({
        load: () => guard((tok) => api.plannerGet(tok)),
        save: (doc) => guard((tok) => api.plannerSave(tok, doc)),
        weddingDate: opts.weddingDate ?? "",
        today: () => warsawDay(new Date()),
        notify: toast,
      });
      plannerView.update(inv);
      main.replaceChildren(plannerView.el);
    }
    else if (view === "ustawienia") {
      settingsView ??= renderSettings({
        load: () => guard((tok) => api.settingsGet(tok)),
        save: (s) => guard((tok) => api.settingsSave(tok, s)),
        base: currentSite().base,
        onCopy: (url) => void copyLink(url),
        onQr: (url) => void showQr(t.settings.qrTitle, url, "QR-DJ"),
        notify: toast,
      });
      main.replaceChildren(settingsView);
    }
    else main.replaceChildren(renderGuests(inv, guestsState, {
      onAdd: () => openForm(null),
      onEdit: (i) => openForm(i),
      onCopy: (i) => void copyLink(inviteLinkFor(i.code)),
      onQr: (i) => void showQr(t.qr.title(i.envelopeName), inviteLinkFor(i.code), qrBaseName(i)),
      onZip: () => void downloadZip(),
      onTableQr: () => { if (data?.eventCode) void showQr(t.guests.tableQrTitle, eventLink(currentSite().base, data.eventCode), "QR-stoly", !isValidEventCode(data.eventCode)); },
      hasEventCode: !!data.eventCode,
      local: currentSite().local,
      zipBusy,
      onHistory: (i) => void showHistory(i),
      onRemove: (i) => void removeInvitation(i),
      isDeleting: (code) => deleting.has(code),
    }));
  }

  function openForm(invitation: AdminInvitation | null) {
    const form = renderGuestForm({
      invitation,
      onCancel: () => modal.close(),
      onSave: async (input) => {
        const saved = await guard((tok) => api.save(tok, input));
        // lista lokalnie od razu (wstawienie/podmiana po kodzie) — bez ryzyka duplikatu przy nieudanym odświeżeniu
        if (data) {
          const i = data.invitations.findIndex((x) => x.code === saved.code);
          if (i >= 0) data.invitations[i] = saved;
          else data.invitations.push(saved);
        }
        modal.close();
        paint();
        toast(t.guests.saved);
        void refresh();
      },
    });
    const modal = openModal(form, invitation ? t.form.editTitle : t.form.addTitle, { dismissible: false });
  }

  async function showHistory(inv: AdminInvitation) {
    try {
      const entries = await guard((tok) => api.history(tok, inv.code));
      const box = h("div", {}, renderHistory(inv, entries),
        h("div", { class: "adm-actions" }, h("button", { class: "adm-btn", onclick: () => modal.close() }, t.close)));
      const modal = openModal(box, t.responses.historyTitle(inv.envelopeName));
    } catch (e) {
      if (!quiet(e)) toast(adminErrorText(e));
    }
  }

  async function removeInvitation(inv: AdminInvitation) {
    if (deleting.has(inv.code)) return;
    const g = generation;
    if (!(await confirmModal(t.guests.confirmDelete(inv.envelopeName), t.confirm))) return;
    if (g !== generation || deleting.has(inv.code)) return;
    deleting.add(inv.code);
    paint();
    try {
      await guard((tok) => api.remove(tok, inv.code));
      if (data) data.invitations = data.invitations.filter((x) => x.code !== inv.code);
      deleting.delete(inv.code);
      paint();
      toast(t.guests.deleted);
      void refresh();
    } catch (e) {
      deleting.delete(inv.code);
      if (!quiet(e)) {
        paint();
        toast(adminErrorText(e));
      }
    }
  }

  const qrBaseName = (i: AdminInvitation) => `${i.code}_${slug(i.envelopeName)}`;

  async function showQr(title: string, url: string, baseName: string, badEventCode = false) {
    const g = generation;
    try {
      const qr = await import("./qr");
      const svg = await qr.qrSvg(url);
      if (g !== generation) return;
      const modal = openModal(renderQrPanel({
        title, url, svg, local: currentSite().local, badEventCode, onClose: () => modal.close(),
        onDownload: (kind) => {
          if (currentSite().local || badEventCode) return; // kod z adresu lokalnego nie zadziała u gości
          void (async () => {
            try {
              if (kind === "svg") downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${baseName}.svg`);
              else downloadBlob(await qr.qrPng(url), `${baseName}.png`);
              toast(t.qr.downloaded);
            } catch { toast(t.guests.qrError); }
          })();
        },
      }), title);
    } catch {
      if (g === generation) toast(t.guests.qrError);
    }
  }

  async function downloadZip() {
    if (!data || zipBusy || currentSite().local) return;
    const g = generation;
    zipBusy = true;
    paint();
    try {
      const qr = await import("./qr");
      const base = currentSite().base;
      const items = await Promise.all(data.invitations.map(async (i) => ({
        name: qr.qrFileName(i.code, i.envelopeName), svg: await qr.qrSvg(inviteLink(base, i.code)) })));
      if (g !== generation) return;
      downloadBlob(qr.qrZip(items), "kody-qr.zip");
      toast(t.guests.zipDone(items.length));
    } catch {
      if (g === generation) toast(t.guests.qrError);
    } finally {
      zipBusy = false;
      if (g === generation) paint();
    }
  }

  async function copyLink(url: string) {
    const local = currentSite().local;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        toast(local ? t.guests.copiedLocal : t.guests.copied);
        return;
      }
    } catch { /* przechodzimy do wersji zapasowej */ }
    // zapas (http w sieci lokalnej, starsze przeglądarki): pole tylko do odczytu z zaznaczonym linkiem
    const field = h("input", { type: "text", readonly: true, class: "adm-input", value: url, "aria-label": t.linkLabel });
    const box = h("div", {}, h("p", {}, t.guests.copyManual), field,
      local ? h("p", { class: "adm-warning" }, t.guests.copyLocalWarning) : null,
      h("div", { class: "adm-actions" }, h("button", { class: "adm-btn", onclick: () => modal.close() }, t.close)));
    const modal = openModal(box, t.guests.actions.copy);
    field.focus();
    field.select();
    try {
      if (document.execCommand("copy")) toast(local ? t.guests.copiedLocal : t.guests.copied);
    } catch { /* użytkownik skopiuje ręcznie */ }
  }

  function renderShell() {
    setHashListener(() => {
      paint();
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    });
    banner.hidden = true;
    root.replaceChildren(
      h("header", { class: "adm-header" },
        h("p", { class: "adm-brand" }, t.brand),
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => logout() }, t.nav.logout)),
      nav, banner, main, toastEl);
    paint();
  }

  token = loadSession(now());
  if (token) void boot();
  else showLogin();
}

/** Produkcja bez apiUrl: zamiast formularza logowania — jasny komunikat. */
export function mountAdminUnavailable(root: HTMLElement): void {
  root.replaceChildren(h("div", { class: "adm-login__card" }, h("p", { class: "adm-error", role: "alert" }, t.notConnected)));
}

// Wejście strony /admin/ (nie uruchamia się w testach — tam mountAdmin wywołują same testy).
if (!import.meta.env?.VITEST) {
  void (async () => {
    const [{ config }, { createAdminApi, adminApiAvailable }] = await Promise.all([import("../config"), import("./api")]);
    const root = document.querySelector<HTMLElement>("#admin");
    if (!root) return;
    const apiUrl = config.apiUrl ?? null;
    if (adminApiAvailable(apiUrl)) mountAdmin(root, {
      api: createAdminApi(apiUrl),
      weddingDate: config.date,
      transport: { stops: config.bus.stops, destination: config.ceremony?.name ?? config.reception.name, start: config.reception.name },
    });
    else mountAdminUnavailable(root);
  })();
}
