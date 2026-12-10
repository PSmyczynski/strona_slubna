import { h } from "../dom";
import { t, adminErrorText } from "../copy";
import type { AdminSettings } from "../types";

/** Jak serwer (JAM_URL): tylko https:// na open.spotify.com lub spotify.link. */
export function isJamUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && (u.hostname === "open.spotify.com" || u.hostname === "spotify.link");
  } catch {
    return false;
  }
}

export interface SettingsViewOptions {
  load(): Promise<AdminSettings>;
  save(s: { jamUrl: string | null }): Promise<AdminSettings>;
  /** adres strony (link DJ-a) */
  base: string;
  onCopy(url: string): void;
  onQr(url: string): void;
  notify(msg: string): void;
}

export function renderSettings(o: SettingsViewOptions): HTMLElement {
  const c = t.settings;
  const root = h("div", { class: "adm-view" });

  const show = (s: AdminSettings) => {
    const dj = `${o.base}/dj/?k=${encodeURIComponent(s.djKey)}`;
    const jam = h("input", { type: "url", id: "st-jam", class: "adm-input", inputmode: "url", autocomplete: "off", placeholder: "https://open.spotify.com/…" });
    jam.value = s.jamUrl ?? "";
    const err = h("p", { class: "adm-error", role: "alert" });
    const save = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, c.save);
    const form = h("form", { class: "adm-card", novalidate: true },
      h("label", { for: "st-jam", class: "adm-label" }, c.jam), jam,
      h("p", { class: "adm-muted" }, c.jamHint), err,
      h("div", { class: "adm-actions" }, save));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = jam.value.trim();
      if (v && !isJamUrl(v)) { err.textContent = c.jamInvalid; jam.focus(); return; }
      err.textContent = "";
      save.disabled = true;
      save.textContent = c.saving;
      try {
        jam.value = (await o.save({ jamUrl: v || null })).jamUrl ?? "";
        o.notify(c.saved);
      } catch (x) {
        err.textContent = adminErrorText(x);
      } finally {
        save.disabled = false;
        save.textContent = c.save;
      }
    });
    root.replaceChildren(
      s.weddingDateSet ? "" : h("p", { class: "adm-warning", "data-nodate": true, role: "note" }, c.noDate),
      form,
      h("section", { class: "adm-card" },
        h("h2", { class: "adm-h2" }, c.dj),
        h("p", { class: "adm-muted" }, c.djHint),
        h("p", { class: "adm-code adm-qr__url" }, dj),
        h("div", { class: "adm-actions" },
          h("button", { type: "button", class: "adm-btn", "data-act": "copy", onclick: () => o.onCopy(dj) }, c.copy),
          h("button", { type: "button", class: "adm-btn", "data-act": "qr", onclick: () => o.onQr(dj) }, c.qr))));
  };

  const load = async () => {
    root.replaceChildren(h("p", { class: "adm-loading", role: "status" }, t.loading));
    try {
      show(await o.load());
    } catch (e) {
      root.replaceChildren(h("div", { class: "adm-card" },
        h("p", { class: "adm-error", role: "alert" }, t.loadError, " ", adminErrorText(e)),
        h("button", { type: "button", class: "adm-btn", onclick: () => void load() }, t.retry)));
    }
  };
  void load();
  return root;
}
