import { describe, expect, it } from "vitest";
import { closeAllModals, openModal } from "./modal";
import { h } from "./dom";

describe("openModal", () => {
  it("dismissible:false — natywne zdarzenie close (bez cancel) też sprząta okno", () => {
    const d = document.createElement("dialog");
    if (typeof d.showModal !== "function") HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    let closed = 0;
    openModal(h("button", {}, "x"), "Okno", { dismissible: false, onClose: () => closed++ });
    const dialog = document.querySelector("dialog.adm-modal")!;
    expect(document.body.classList.contains("adm-modal-open")).toBe(true);
    dialog.dispatchEvent(new Event("close"));
    expect(document.querySelector("dialog.adm-modal")).toBeNull();
    expect(document.body.classList.contains("adm-modal-open")).toBe(false);
    expect(closed).toBe(1);
    closeAllModals();
  });
});
