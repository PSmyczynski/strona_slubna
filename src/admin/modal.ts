import { h } from "./dom";
import { t } from "./copy";

export interface Modal {
  close(): void;
}

export interface ModalOptions {
  onClose?: () => void;
  /** false: klik w tło i Esc nie zamykają (formularz — ochrona przed utratą danych). Domyślnie true. */
  dismissible?: boolean;
}

const open = new Set<Modal>();

/** Zamyka wszystkie otwarte okna (przy wylogowaniu — żadne dane gości nie mogą zostać na ekranie). */
export function closeAllModals(): void {
  for (const m of [...open]) m.close();
}

/** Okno modalne: <dialog> tam, gdzie jest (Safari 15.4+), w przeciwnym razie nakładka z role="dialog" aria-modal. */
export function openModal(content: HTMLElement, label: string, opts: ModalOptions = {}): Modal {
  const dismissible = opts.dismissible ?? true;
  const previous = document.activeElement as HTMLElement | null;
  const probe = document.createElement("dialog");
  const native = typeof probe.showModal === "function";
  let done = false;
  let host: HTMLElement;

  const modal: Modal = { close: finish };
  function finish() {
    if (done) return;
    done = true;
    open.delete(modal);
    document.removeEventListener("keydown", onKey);
    host.remove();
    if (open.size === 0) document.body.classList.remove("adm-modal-open");
    previous?.focus?.();
    opts.onClose?.();
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      if (dismissible) finish();
    }
  }

  const panel = h("div", { class: "adm-modal__panel" }, content);
  if (native) {
    const d = probe as HTMLDialogElement;
    d.className = "adm-modal adm-modal--native";
    d.setAttribute("aria-label", label);
    d.append(panel);
    d.addEventListener("cancel", (e) => { e.preventDefault(); if (dismissible) finish(); });
    // zamknięcie przez przeglądarkę (close watcher) bez „cancel” — też sprzątamy
    d.addEventListener("close", finish);
    d.addEventListener("click", (e) => { if (dismissible && e.target === d) finish(); });
    host = d;
    document.body.append(d);
    d.showModal();
  } else {
    const o = h("div", { class: "adm-modal adm-modal--overlay", role: "dialog", "aria-modal": "true", "aria-label": label }, panel);
    o.addEventListener("click", (e) => { if (dismissible && e.target === o) finish(); });
    document.addEventListener("keydown", onKey);
    host = o;
    document.body.append(o);
  }
  open.add(modal);
  document.body.classList.add("adm-modal-open");
  const focusable = panel.querySelector<HTMLElement>("input:not([hidden]), textarea, select, button");
  focusable?.focus();
  return modal;
}

export function confirmModal(message: string, confirmLabel: string): Promise<boolean> {
  return new Promise((resolve) => {
    let answer = false;
    const box = h("div", { class: "adm-confirm" },
      h("p", {}, message),
      h("div", { class: "adm-actions" },
        h("button", { type: "button", class: "adm-btn adm-btn--danger", onclick: () => { answer = true; modal.close(); } }, confirmLabel),
        h("button", { type: "button", class: "adm-btn", onclick: () => modal.close() }, t.form.cancel)));
    const modal = openModal(box, message, { onClose: () => resolve(answer) });
  });
}
