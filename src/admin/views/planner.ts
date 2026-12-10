import { h } from "../dom";
import { t, adminErrorText } from "../copy";
import { confirmModal, openModal } from "../modal";
import { downloadBlob } from "../download";
import { AdminError } from "../types";
import type { AdminInvitation, PlannerDoc, PlannerItem, PlannerPricing, PlannerTask } from "../types";
import {
  budgetCsv, deadlines, fmtZl, headcount, itemCost, itemPaid, parseZl, starterDoc, tasksCsv, totals,
} from "../planner";
import type { Headcount } from "../planner";

export interface PlannerViewOptions {
  load(): Promise<PlannerDoc>;
  /** inna wersja na serwerze → AdminError("conflict") */
  save(doc: PlannerDoc): Promise<PlannerDoc>;
  /** data ślubu z configu (terminy listy startowej) */
  weddingDate: string;
  /** dzisiejsza data "YYYY-MM-DD" (Warszawa) */
  today(): string;
  notify(msg: string): void;
}

const c = t.planner;
const fmtDay = (d: string) => d.split("-").reverse().join(".");
/** Krótki losowy identyfikator; randomUUID działa tylko w https/localhost — po http w sieci domowej zapas z Math.random. */
const newId = (): string => {
  try {
    return crypto.randomUUID().slice(0, 8);
  } catch {
    return "x" + Math.random().toString(36).slice(2, 9);
  }
};
const isConflict = (e: unknown) => e instanceof AdminError && e.kind === "conflict";
const errorText = (e: unknown) => (isConflict(e) ? c.conflict : adminErrorText(e));
const zlInput = (gr: number) => (gr ? (gr / 100).toFixed(2).replace(".", ",").replace(/,00$/, "") : "");

export function createPlannerView(o: PlannerViewOptions): { el: HTMLElement; update(invs: AdminInvitation[]): void } {
  const el = h("div", { class: "adm-view adm-planner" });
  const status = h("div", { class: "adm-error", role: "alert" });
  let doc: PlannerDoc | null = null;
  let hc: Headcount = { wedding: 0, confirmed: 0, pending: 0, afterParty: 0 };
  let busy = false;
  let blank = false; // „Zacznij od zera” — pusty planer bez ekranu startowego

  const showError = (e: unknown) => {
    status.replaceChildren(errorText(e), " ",
      ...(isConflict(e) ? [h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => void load() }, c.reload)] : []));
  };

  /** Zapis całego dokumentu po zmianie `mutate`; w trakcie zapisu kontrolki są zablokowane. Błąd idzie do wywołującego. */
  async function commit(mutate: (d: PlannerDoc) => void): Promise<void> {
    if (!doc || busy) return;
    const next = structuredClone(doc);
    mutate(next);
    busy = true;
    for (const x of el.querySelectorAll<HTMLInputElement | HTMLButtonElement>("button, input, select, textarea")) x.disabled = true;
    try {
      doc = await o.save(next);
      status.replaceChildren();
      o.notify(c.saved);
    } finally {
      busy = false;
      render();
    }
  }
  const inline = (mutate: (d: PlannerDoc) => void) => { commit(mutate).catch(showError); };

  async function load() {
    el.replaceChildren(h("p", { class: "adm-loading", role: "status" }, t.loading));
    try {
      doc = await o.load();
      status.replaceChildren();
      render();
    } catch (e) {
      el.replaceChildren(h("div", { class: "adm-card" },
        h("p", { class: "adm-error", role: "alert" }, t.loadError, " ", adminErrorText(e)),
        h("button", { type: "button", class: "adm-btn", onclick: () => void load() }, t.retry)));
    }
  }

  function render() {
    if (!doc) return;
    if (doc.version === 0 && !doc.items.length && !doc.tasks.length && !blank) {
      el.replaceChildren(status, h("section", { class: "adm-card" },
        h("h2", { class: "adm-h2" }, c.startTitle),
        h("p", { class: "adm-muted" }, c.startHint),
        h("div", { class: "adm-actions" },
          h("button", { type: "button", class: "adm-btn adm-btn--primary",
            onclick: () => inline((d) => Object.assign(d, starterDoc(o.weddingDate, o.today(), newId))) }, c.starter),
          h("button", { type: "button", class: "adm-btn", onclick: () => { blank = true; render(); } }, c.blank))));
      return;
    }
    el.replaceChildren(status, summaryCard(doc), deadlinesCard(doc), budgetCard(doc), tasksCard(doc));
  }

  const tile = (id: string, label: string, value: string, detail?: string | null, warn = false) =>
    h("div", { class: `adm-tile${warn ? " is-warn" : ""}`, "data-tile": id },
      h("div", { class: "adm-tile__value" }, value),
      h("div", { class: "adm-tile__label" }, label),
      detail ? h("div", { class: "adm-tile__detail" }, detail) : null);

  function summaryCard(d: PlannerDoc) {
    const s = totals(d, hc);
    const budget = h("input", { type: "text", id: "pl-budget", class: "adm-input", inputmode: "decimal", autocomplete: "off" });
    budget.value = d.budget === null ? "" : zlInput(d.budget);
    const err = h("p", { class: "adm-error", role: "alert" });
    const form = h("form", { class: "adm-planner__budget", novalidate: true },
      h("label", { for: "pl-budget", class: "adm-label" }, c.budgetLabel),
      h("div", { class: "adm-toolbar" }, budget, h("button", { type: "submit", class: "adm-btn" }, c.budgetSave)), err);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = budget.value.trim();
      const gr = v ? parseZl(v) : null;
      if (v && gr === null) { err.textContent = c.amountInvalid; return; }
      inline((x) => { x.budget = gr; });
    });
    return h("section", { class: "adm-card" },
      h("h2", { class: "adm-h2" }, c.summary),
      h("div", { class: "adm-tiles" },
        tile("budget", c.tiles.budget, s.budget === null ? "—" : fmtZl(s.budget), s.budget === null ? c.noBudget : null),
        tile("planned", c.tiles.planned, fmtZl(s.planned)),
        tile("paid", c.tiles.paid, fmtZl(s.paid)),
        tile("due", c.tiles.due, fmtZl(s.due)),
        s.left === null ? null : tile("left", c.tiles.left, fmtZl(s.left), s.left < 0 ? c.over : null, s.left < 0),
        tile("guests", c.tiles.guests, String(hc.wedding),
          c.guestsDetail(hc.confirmed, hc.pending) + (hc.afterParty ? ` · ${c.afterPartyDetail(hc.afterParty)}` : ""))),
      form);
  }

  function deadlinesCard(d: PlannerDoc) {
    const list = deadlines(d, o.today());
    return h("section", { class: "adm-card" },
      h("h2", { class: "adm-h2" }, c.deadlines),
      list.length
        ? h("ul", { class: "adm-list" }, ...list.map((x) =>
          h("li", { "data-deadline": true, "data-overdue": x.overdue, class: x.overdue ? "is-overdue" : null },
            h("strong", {}, fmtDay(x.date)), " · ",
            x.kind === "payment" ? c.payment(x.label) : c.task(x.label),
            x.amount === null ? null : ` · ${fmtZl(x.amount)}`,
            x.overdue ? h("span", { class: "adm-badge" }, c.overdue) : null)))
        : h("p", { class: "adm-muted" }, c.noDeadlines));
  }

  function itemRow(it: PlannerItem) {
    const cost = itemCost(it, hc), paid = itemPaid(it);
    const persons = it.pricing === "perGuest" ? hc.wedding : it.pricing === "perAfterParty" ? hc.afterParty : null;
    return h("li", { class: "adm-planner__row", "data-item": it.id },
      h("div", {},
        h("strong", {}, it.name), it.vendor ? h("span", { class: "adm-muted" }, ` · ${it.vendor}`) : null,
        h("div", {}, persons === null ? fmtZl(cost) : c.perPerson(fmtZl(it.amount), persons, fmtZl(cost))),
        h("div", { class: "adm-muted" }, paid > cost ? c.overpaid(fmtZl(paid - cost)) : c.paidLeft(fmtZl(paid), fmtZl(cost - paid))),
        it.payments.length ? h("ul", { class: "adm-list adm-list--tight" }, ...it.payments.map((p, i) => {
          const box = h("input", { type: "checkbox", class: "adm-switch", "data-paid": `${it.id}:${i}`,
            onchange: () => inline((x) => { x.items.find((y) => y.id === it.id)!.payments[i].paid = !p.paid; }) });
          box.checked = p.paid;
          return h("li", {}, h("label", { class: "adm-toggle" }, box,
            h("span", {}, c.paymentLine(fmtZl(p.amount), p.due ? fmtDay(p.due) : null))));
        })) : null,
        it.note ? h("p", { class: "adm-muted" }, it.note) : null),
      h("div", { class: "adm-actions adm-planner__acts" },
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => itemForm(it) }, c.edit),
        h("button", { type: "button", class: "adm-btn adm-btn--small adm-btn--danger-text",
          onclick: async () => { if (await confirmModal(c.confirmItem(it.name), t.confirm)) inline((x) => { x.items = x.items.filter((y) => y.id !== it.id); }); } },
          c.remove)));
  }

  function budgetCard(d: PlannerDoc) {
    const groups = new Map<string, PlannerItem[]>();
    for (const it of d.items) groups.set(it.category, [...(groups.get(it.category) ?? []), it]);
    return h("section", { class: "adm-card" },
      h("h2", { class: "adm-h2" }, c.budget),
      d.items.length ? null : h("p", { class: "adm-muted" }, c.noItems),
      ...[...groups].map(([cat, items]) => h("div", { class: "adm-planner__group" },
        h("h3", { class: "adm-h3" }, cat || c.category, " · ", fmtZl(items.reduce((s, it) => s + itemCost(it, hc), 0))),
        h("ul", { class: "adm-list" }, ...items.map(itemRow)))),
      h("div", { class: "adm-actions" },
        h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: () => itemForm(null) }, c.addItem),
        h("button", { type: "button", class: "adm-btn", onclick: () => downloadBlob(new Blob([budgetCsv(d, hc)], { type: "text/csv;charset=utf-8" }), "budzet.csv") }, c.budgetCsv)));
  }

  function taskRow(task: PlannerTask) {
    const box = h("input", { type: "checkbox", class: "adm-switch", "data-task-done": task.id,
      onchange: () => inline((x) => { x.tasks.find((y) => y.id === task.id)!.done = !task.done; }) });
    box.checked = task.done;
    const meta = [task.due ? fmtDay(task.due) : "", task.who].filter(Boolean).join(" · ");
    return h("li", { class: "adm-planner__row", "data-task": task.id },
      h("label", { class: "adm-toggle" }, box, h("span", {}, task.title, meta ? h("span", { class: "adm-muted" }, ` · ${meta}`) : null)),
      h("div", { class: "adm-actions adm-planner__acts" },
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => taskForm(task) }, c.edit),
        h("button", { type: "button", class: "adm-btn adm-btn--small adm-btn--danger-text",
          onclick: async () => { if (await confirmModal(c.confirmTask(task.title), t.confirm)) inline((x) => { x.tasks = x.tasks.filter((y) => y.id !== task.id); }); } },
          c.remove)));
  }

  function tasksCard(d: PlannerDoc) {
    const open = d.tasks.filter((x) => !x.done).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
    const done = d.tasks.filter((x) => x.done);
    return h("section", { class: "adm-card" },
      h("h2", { class: "adm-h2" }, c.tasks),
      open.length ? h("ul", { class: "adm-list" }, ...open.map(taskRow)) : h("p", { class: "adm-muted" }, c.noTasks),
      done.length ? h("details", {}, h("summary", {}, c.done(done.length)), h("ul", { class: "adm-list" }, ...done.map(taskRow))) : null,
      h("div", { class: "adm-actions" },
        h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: () => taskForm(null) }, c.addTask),
        h("button", { type: "button", class: "adm-btn", onclick: () => downloadBlob(new Blob([tasksCsv(d)], { type: "text/csv;charset=utf-8" }), "zadania.csv") }, c.tasksCsv)));
  }

  /** Okno formularza: zapis przez commit; błąd zostawia formularz z treścią (konflikt — z „Odśwież”). */
  function formModal(title: string, fields: Node[], build: () => ((d: PlannerDoc) => void) | string) {
    const err = h("p", { class: "adm-error", role: "alert" });
    const reload = h("button", { type: "button", class: "adm-btn", hidden: true, onclick: () => void load() }, c.reload);
    const save = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, c.save);
    const form = h("form", { class: "adm-form", novalidate: true },
      h("h2", { class: "adm-h2" }, title), ...fields, err,
      h("div", { class: "adm-actions" }, save, reload, h("button", { type: "button", class: "adm-btn", onclick: () => modal.close() }, t.form.cancel)));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const mutate = build();
      if (typeof mutate === "string") { err.textContent = mutate; return; }
      save.disabled = true;
      save.textContent = c.saving;
      try {
        await commit(mutate);
        modal.close();
      } catch (x) {
        err.textContent = errorText(x);
        reload.hidden = !isConflict(x);
      } finally {
        save.disabled = false;
        save.textContent = c.save;
      }
    });
    const modal = openModal(form, title, { dismissible: false });
  }

  const field = (id: string, label: string, input: HTMLElement) => [h("label", { for: id, class: "adm-label" }, label), input];
  const text = (id: string, value: string, max: number, extra: Record<string, string> = {}) => {
    const i = h("input", { type: "text", id, class: "adm-input", maxlength: max, autocomplete: "off", ...extra });
    i.value = value;
    return i;
  };

  function itemForm(it: PlannerItem | null) {
    const id = it?.id ?? newId(); // raz na formularz: ponowienie po zgubionej odpowiedzi nie dubluje wydatku
    const name = text("pf-name", it?.name ?? "", 80);
    const categories = [...new Set(doc?.items.map((x) => x.category).filter(Boolean))];
    const category = text("pf-category", it?.category ?? "", 40, { list: "pf-categories" });
    const vendor = text("pf-vendor", it?.vendor ?? "", 80);
    const pricing = h("select", { id: "pf-pricing", class: "adm-input" },
      ...(Object.keys(c.pricingOptions) as PlannerPricing[]).map((k) => h("option", { value: k }, c.pricingOptions[k])));
    pricing.value = it?.pricing ?? "fixed";
    const amount = text("pf-amount", zlInput(it?.amount ?? 0), 20, { inputmode: "decimal" });
    const amountLabel = h("label", { for: "pf-amount", class: "adm-label" });
    const syncLabel = () => { amountLabel.textContent = pricing.value === "fixed" ? c.amountFixed : c.amountPerPerson; };
    pricing.addEventListener("change", syncLabel);
    syncLabel();
    const note = h("textarea", { id: "pf-note", class: "adm-input", rows: 2, maxlength: 300 });
    note.value = it?.note ?? "";

    let n = 0;
    const pays: { amount: HTMLInputElement; due: HTMLInputElement; paid: HTMLInputElement; row: HTMLElement }[] = [];
    const payList = h("div", { class: "adm-planner__pays" });
    const addPay = (p = { amount: 0, due: null as string | null, paid: false }) => {
      const i = n++;
      const a = text(`pf-pay-amount-${i}`, zlInput(p.amount), 20, { inputmode: "decimal", "aria-label": c.paymentAmount });
      const due = h("input", { type: "date", id: `pf-pay-due-${i}`, class: "adm-input", "aria-label": c.paymentDue });
      due.value = p.due ?? "";
      const paid = h("input", { type: "checkbox", id: `pf-pay-paid-${i}`, class: "adm-switch" });
      paid.checked = p.paid;
      const entry = { amount: a, due, paid, row: h("div") };
      entry.row = h("div", { class: "adm-planner__pay" }, a, due,
        h("label", { class: "adm-toggle", for: `pf-pay-paid-${i}` }, paid, h("span", {}, c.paymentPaid)),
        h("button", { type: "button", class: "adm-btn adm-btn--ghost adm-btn--small",
          onclick: () => { pays.splice(pays.indexOf(entry), 1); entry.row.remove(); } }, c.remove));
      pays.push(entry);
      payList.append(entry.row);
    };
    it?.payments.forEach(addPay);

    formModal(it ? c.itemEdit : c.itemAdd, [
      ...field("pf-name", c.name, name),
      ...field("pf-category", c.category, category),
      h("datalist", { id: "pf-categories" }, ...categories.map((x) => h("option", { value: x }))),
      ...field("pf-vendor", c.vendor, vendor),
      ...field("pf-pricing", c.pricing, pricing),
      amountLabel, amount,
      h("fieldset", { class: "adm-fieldset" }, h("legend", { class: "adm-label" }, c.payments), payList,
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => addPay() }, c.addPayment)),
      ...field("pf-note", c.note, note),
    ], () => {
      if (!name.value.trim()) return c.nameRequired;
      const gr = amount.value.trim() ? parseZl(amount.value) : 0;
      const payments = pays.map((p) => ({ amount: parseZl(p.amount.value), due: p.due.value || null, paid: p.paid.checked }));
      if (gr === null || payments.some((p) => p.amount === null)) return c.amountInvalid;
      const next: PlannerItem = {
        id, category: category.value.trim(), name: name.value.trim(), vendor: vendor.value.trim(),
        note: note.value.trim(), pricing: pricing.value as PlannerPricing, amount: gr,
        payments: payments as PlannerItem["payments"],
      };
      return (d) => {
        const i = d.items.findIndex((x) => x.id === next.id);
        if (i >= 0) d.items[i] = next;
        else d.items.push(next);
      };
    });
  }

  function taskForm(task: PlannerTask | null) {
    const id = task?.id ?? newId();
    const title = text("pt-title", task?.title ?? "", 120);
    const due = h("input", { type: "date", id: "pt-due", class: "adm-input" });
    due.value = task?.due ?? "";
    const who = text("pt-who", task?.who ?? "", 40);
    formModal(task ? c.taskEdit : c.taskAdd, [
      ...field("pt-title", c.title, title),
      ...field("pt-due", c.due, due),
      ...field("pt-who", c.who, who),
    ], () => {
      if (!title.value.trim()) return c.titleRequired;
      const next: PlannerTask = { id, title: title.value.trim(), due: due.value || null, who: who.value.trim(), done: task?.done ?? false };
      return (d) => {
        const i = d.tasks.findIndex((x) => x.id === next.id);
        if (i >= 0) d.tasks[i] = next;
        else d.tasks.push(next);
      };
    });
  }

  void load();
  return {
    el,
    update(invs) {
      hc = headcount(invs);
      if (!busy) render();
    },
  };
}
