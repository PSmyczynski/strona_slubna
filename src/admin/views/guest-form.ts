import { h } from "../dom";
import { MAX_NAME, MAX_NOTES } from "../../rsvp/model";
import { t, adminErrorText } from "../copy";
import { addPersonSlot, removePersonSlot, slotHasAnswer } from "../slots";
import type { AdminInvitation, AdminInvitationInput } from "../types";

const SLOTS = 8;

export interface GuestFormOptions {
  invitation: AdminInvitation | null;
  onSave: (input: AdminInvitationInput) => Promise<void>;
  onCancel: () => void;
}

export function renderGuestForm({ invitation, onSave, onCancel }: GuestFormOptions): HTMLFormElement {
  const c = t.form;
  const initial = invitation?.slots ?? Array<string>(SLOTS).fill("");
  const err = h("p", { class: "adm-error", role: "alert" });
  const attendance = invitation?.response?.attendance ?? null;

  const name = h("input", { type: "text", name: "envelopeName", id: "gf-name", class: "adm-input", maxlength: MAX_NAME, placeholder: c.envelopeHint, autocomplete: "off" });
  name.value = invitation?.envelopeName ?? "";

  const inputs: HTMLInputElement[] = [];
  const rows: HTMLElement[] = [];
  const values = () => inputs.map((i) => i.value);

  for (let i = 0; i < SLOTS; i++) {
    const input = h("input", { type: "text", name: `slot${i}`, id: `gf-slot${i}`, class: "adm-input", maxlength: MAX_NAME, autocomplete: "off", "aria-label": c.person(i + 1) });
    input.value = initial[i] ?? "";
    const row = h("div", { class: "adm-slot", "data-slot": i },
      h("label", { for: `gf-slot${i}`, class: "adm-slot__label" }, c.person(i + 1)),
      input,
      h("button", { type: "button", class: "adm-btn adm-btn--ghost", "data-remove": i, "aria-label": c.removePerson(i + 1),
        onclick: () => {
          const next = removePersonSlot(values(), i);
          inputs.forEach((x, k) => (x.value = next[k]));
          row.hidden = true;
        } }, c.remove));
    // widoczne: zajęte sloty; dla nowego zaproszenia dodatkowo pierwszy
    row.hidden = !(input.value.trim() || (!invitation && i === 0));
    inputs.push(input);
    rows.push(row);
  }

  const addBtn = h("button", { type: "button", class: "adm-btn", "data-add-person": true,
    onclick: () => {
      const i = addPersonSlot(values(), attendance);
      if (i < 0) { err.textContent = c.maxPersons; return; }
      // zapas: slot miał odpowiedź poprzedniej osoby (osób między slotami nigdy nie przesuwamy)
      err.textContent = slotHasAnswer(i, attendance) ? c.slotReuse : "";
      rows[i].hidden = false;
      inputs[i].focus();
    } }, c.addPerson);

  const toggle = (id: string, label: string, on: boolean) => {
    const box = h("input", { type: "checkbox", id, name: id, class: "adm-switch" });
    box.checked = on;
    return { box, el: h("label", { class: "adm-toggle", for: id }, box, h("span", {}, label)) };
  };
  const plusOne = toggle("gf-plus", c.plusOne, invitation?.plusOne ?? false);
  const bus = toggle("gf-bus", c.bus, invitation?.bus ?? false);
  const lodging = toggle("gf-lodging", c.lodging, invitation?.lodging ?? false);
  const afterParty = toggle("gf-after", c.afterParty, invitation?.afterParty ?? false);

  const notes = h("textarea", { name: "notes", id: "gf-notes", class: "adm-input", rows: 3, maxlength: MAX_NOTES });
  notes.value = invitation?.notes ?? "";

  const save = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, c.save);
  const form = h("form", { class: "adm-form", novalidate: true },
    h("h2", { class: "adm-h2" }, invitation ? c.editTitle : c.addTitle),
    invitation ? h("p", { class: "adm-muted" }, c.code(invitation.code)) : null,
    invitation?.response ? h("p", { class: "adm-warning", "data-warning": true, role: "note" }, c.warning) : null,
    h("label", { for: "gf-name", class: "adm-label" }, c.envelopeName), name,
    h("fieldset", { class: "adm-fieldset" }, h("legend", { class: "adm-label" }, c.persons), ...rows, addBtn),
    h("div", { class: "adm-toggles" }, plusOne.el, bus.el, lodging.el, afterParty.el),
    h("label", { for: "gf-notes", class: "adm-label" }, c.notes), notes,
    err,
    h("div", { class: "adm-actions" }, save, h("button", { type: "button", class: "adm-btn", onclick: onCancel }, t.form.cancel)));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    const envelopeName = name.value.trim();
    const slots = values().map((s) => s.trim());
    if (!envelopeName) { err.textContent = c.errName; name.focus(); return; }
    if (slots.every((s) => !s)) { err.textContent = c.errPersons; return; }
    const input: AdminInvitationInput = {
      ...(invitation ? { code: invitation.code } : {}),
      envelopeName, slots, plusOne: plusOne.box.checked, bus: bus.box.checked, lodging: lodging.box.checked,
      afterParty: afterParty.box.checked, notes: notes.value.trim(),
    };
    save.disabled = true;
    save.textContent = c.saving;
    try {
      await onSave(input);
    } catch (x) {
      err.textContent = adminErrorText(x);
      save.disabled = false;
      save.textContent = c.save;
    }
  });
  return form;
}
