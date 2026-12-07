import { h } from "../dom";
import { t, adminErrorText } from "../copy";

export function renderLogin(opts: { login: (password: string) => Promise<void>; notice?: string }): HTMLElement {
  const err = h("p", { class: "adm-error", role: "alert" });
  const note = h("p", { class: "adm-notice", role: "status" }, opts.notice ?? "");
  const input = h("input", { type: "password", id: "adm-pw", name: "password", autocomplete: "current-password", required: true, class: "adm-input" });
  const btn = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, t.login.submit);
  const form = h("form", { class: "adm-login__form" },
    h("label", { for: "adm-pw", class: "adm-label" }, t.login.password), input, err, btn);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    note.textContent = "";
    btn.disabled = true;
    btn.textContent = t.login.busy;
    try {
      await opts.login(input.value);
    } catch (x) {
      err.textContent = adminErrorText(x, { login: true });
      btn.disabled = false;
      btn.textContent = t.login.submit;
      input.select();
    }
  });
  return h("main", { class: "adm-login" },
    h("div", { class: "adm-login__card" },
      h("p", { class: "adm-brand" }, t.brand), h("h1", { class: "adm-title" }, t.login.heading), note, form));
}
