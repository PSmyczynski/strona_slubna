import { h } from "../dom";
import { t } from "../copy";

export interface QrPanelOptions {
  title: string;
  url: string;
  /** SVG z biblioteki qrcode (zbudowany z naszego adresu; żadne dane gości nie trafiają do tego ciągu). */
  svg: string;
  /** Adres lokalny: pobieranie zablokowane (kod wydrukowany z localhost nie zadziała u gości). */
  local: boolean;
  /** Kod wydarzenia, którego strona nie zaakceptuje (zła długość/znaki): pobieranie zablokowane. */
  badEventCode?: boolean;
  onDownload(kind: "svg" | "png"): void;
  onClose?(): void;
}

export function renderQrPanel(o: QrPanelOptions): HTMLElement {
  const img = h("img", {
    class: "adm-qr__img", alt: t.qr.alt, width: 256, height: 256,
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(o.svg)}`,
  });
  const dl = (kind: "svg" | "png", label: string) =>
    h("button", { type: "button", class: "adm-btn adm-btn--primary", "data-dl": kind, disabled: o.local || !!o.badEventCode, onclick: () => o.onDownload(kind) }, label);
  return h("div", { class: "adm-qr" },
    h("p", { class: "adm-qr__title" }, o.title),
    img,
    h("p", { class: "adm-code adm-qr__url" }, o.url),
    o.local ? h("p", { class: "adm-warning", role: "alert" }, t.qr.localBlocked) : null,
    o.badEventCode ? h("p", { class: "adm-warning", role: "alert" }, t.qr.badEventCode) : null,
    h("div", { class: "adm-actions" }, dl("svg", t.qr.svg), dl("png", t.qr.png),
      o.onClose ? h("button", { type: "button", class: "adm-btn", onclick: o.onClose }, t.close) : null));
}
