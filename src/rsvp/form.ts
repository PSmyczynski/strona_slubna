import { ApiError, stopLabel } from "../api/types";
import type { Api, GuestCourse, Invitation, RsvpResponse, StopOption } from "../api/types";
import { busLabel, resolveBus } from "../lib/courses";
import type { BusChoice } from "../lib/courses";
import type { WeddingConfig } from "../config/types";
import { copy } from "../copy";
import { longDate } from "../page/format";
import "./rsvp.css";
import { telHref } from "../page/format";
import { addDays } from "../page/stage";
import { attendingCount, coursesFor, DIR, initialState, isClosed, MAX_NAME, MAX_NOTES, maxGuests, normalize, seatCap, validate } from "./model";
import type { BusKey } from "./model";

export interface RsvpOptions {
  invitation: Invitation;
  api: Api;
  /** przystanki z configu — gdy transport w panelu niezapisany (courses null) */
  stops: StopOption[];
  /** kursy z panelu (zaproszenie.transport); null — tryb przystanków z configu */
  courses?: GuestCourse[] | null;
  deadline: string | null;
  now: Date;
  contact: WeddingConfig["contact"];
  /** data ślubu (config.date) — tylko do etykiet „Wesele 18.08” / „Poprawiny 19.08” */
  date?: string;
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | number> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false) continue;
    node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) node.append(c);
  return node;
}

/** "2028-06-30" → "30 CZERWCA 2028" (nazwy miesięcy: copy.page.months, wspólne ze stroną) */
function deadlineLabel(deadline: string | null): string | null {
  return deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? longDate(deadline).toLocaleUpperCase("pl") : null;
}

let uid = 0;
/** Komunikat serwera (apps-script/Logic.js validateResponse), gdy przystanek zniknął z listy w panelu. */
const STOP_REJECTED = "Wybierz przystanek z listy";
/** Komunikat serwera (seatProblem), gdy kurs zapełnił się w międzyczasie. */
const SEATS_GONE = "Brak wolnych miejsc w tym kursie — wybierz inny";

export function mountRsvp(el: HTMLElement, opts: RsvpOptions): void {
  const { invitation: inv, api, stops, deadline, now, contact, date } = opts;
  const courses = opts.courses ?? null;
  const stopNames = stops.map((s) => s.name);
  const state: RsvpResponse = initialState(inv, courses);
  // para zapisała transport bez przystanków — stary wybór odrzuciłby serwer, a gość nie ma pola, by go poprawić
  if (!courses && stopNames.length === 0 && state.bus) state.bus.stop = null;
  /** etykieta wyboru do podsumowania: przy kursach „14:00 · Wrocław”, inaczej nazwa przystanku */
  const choiceLabel = (b: BusChoice, key: BusKey): string | null => {
    if (!courses) return b.stop;
    const r = resolveBus(b, courses, DIR[key]);
    return r ? busLabel(r.course, r.stop) : null;
  };
  /** zwracamy się do kilku osób z zaproszenia („Potwierdźcie”, „Wasza odpowiedź”) */
  const couple = inv.people.length > 1;
  /** pytania o całą grupę — z osobą towarzyszącą też („Pojedziecie autobusem?”) */
  const plural = couple || inv.plusOne;
  const idp = `rsvp${++uid}`;
  let busy = false;

  const card = h("div", { class: "rsvp-card" });
  el.replaceChildren(card);

  function show(...nodes: Node[]): void {
    card.replaceChildren(...nodes);
  }
  function focusHeading(): void {
    card.querySelector<HTMLElement>("h2")?.focus();
  }

  function showClosed(): void {
    show(
      h("header", {}, h("h2", { tabindex: -1 }, copy.rsvp.closedTitle), h("p", {}, copy.rsvp.closedLead)),
      h(
        "ul",
        { class: "rsvp-contact" },
        ...contact.map((c) =>
          h(
            "li",
            {},
            h("span", { class: "rsvp-contact-name" }, c.name),
            h("a", { href: telHref(c.phone) }, c.phone),
          ),
        ),
      ),
    );
    focusHeading();
  }

  function showThanks(sent: RsvpResponse): void {
    const lines: string[] = inv.people.map((p) =>
      sent.attendance[p.id] ? copy.rsvp.present(p.name) : copy.rsvp.absent(p.name),
    );
    if (sent.companion) lines.push(copy.rsvp.companionSummary(sent.companion));
    if (sent.bus) lines.push(sent.bus.wanted ? copy.rsvp.busSummary(sent.bus.seats, choiceLabel(sent.bus, "bus")) : copy.rsvp.busNo);
    if (sent.busBack) {
      lines.push(sent.busBack.wanted ? copy.rsvp.busBackSummary(sent.busBack.seats, choiceLabel(sent.busBack, "busBack")) : copy.rsvp.busBackNo);
    }
    if (sent.lodging) {
      lines.push(sent.lodging.wanted ? copy.rsvp.lodgingSummary(sent.lodging.persons) : copy.rsvp.lodgingNo);
    }
    if (sent.afterParty) {
      const who = sent.afterParty.who ?? {};
      const names = inv.people.filter((p) => who[p.id]).map((p) => p.name);
      if (who["+1"] && sent.companion) names.push(sent.companion);
      lines.push(copy.rsvp.afterPartySummary(names));
    }
    const change = h("button", { type: "button", class: "rsvp-change" }, copy.rsvp.change);
    change.addEventListener("click", () => {
      showForm();
      focusHeading();
    });
    show(
      h("header", {}, h("h2", { tabindex: -1 }, copy.rsvp.thanksTitle), h("p", {}, couple ? copy.rsvp.thanksLead : copy.rsvp.thanksLeadSingle)),
      h("ul", { class: "rsvp-summary" }, ...lines.map((l) => h("li", {}, l))),
      change,
    );
    focusHeading();
  }

  function showForm(): void {
    const fields: { key: string; focus: HTMLElement; err: HTMLElement }[] = [];
    let submittedOnce = false;

    const form = h("form", { novalidate: true, "aria-label": copy.rsvp.title });
    const status = h("p", { class: "rsvp-status", "aria-live": "polite", role: "status" });

    const errEl = (key: string, focus: HTMLElement): HTMLElement => {
      const err = h("p", { class: "rsvp-err", id: `${idp}-err-${key.replace(/\./g, "-")}`, hidden: true });
      fields.push({ key, focus, err });
      return err;
    };
    const tile = (name: string, value: string, text: string, checked: boolean): [HTMLLabelElement, HTMLInputElement] => {
      const input = h("input", { type: "radio", name, value, class: "tile-in" });
      input.checked = checked;
      return [h("label", { class: "tile" }, input, h("span", {}, text)), input];
    };
    const select = (name: string, label: string): [HTMLElement, HTMLSelectElement] => {
      const id = `${idp}-${name}`;
      const sel = h("select", { name, id });
      return [h("div", { class: "sub-row" }, h("label", { for: id }, label), sel), sel];
    };

    // ---- nagłówek
    const until = deadlineLabel(deadline);
    form.append(
      h(
        "header",
        {},
        h("h2", { tabindex: -1 }, couple ? copy.rsvp.title : copy.rsvp.titleSingle),
        h(
          "p",
          {},
          couple
            ? inv.plusOne ? copy.rsvp.leadPlusOne : copy.rsvp.lead
            : inv.plusOne ? copy.rsvp.leadSinglePlusOne : copy.rsvp.leadSingle,
        ),
        ...(until ? [h("span", { class: "caps-s" }, copy.rsvp.until(until))] : []),
      ),
    );

    // ---- poprawiny: osobne pytanie przy każdej osobie (id osoby albo "+1"), widoczne od początku
    const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
    const afterPartyQuestion = (id: string): HTMLElement => {
      const cur = state.afterParty?.who?.[id];
      const [yes, yesIn] = tile(`ap-${id}`, "yes", copy.rsvp.afterPartyYes, cur === true);
      const [no, noIn] = tile(`ap-${id}`, "no", copy.rsvp.afterPartyNo, cur === false);
      const answer = (v: boolean) => () => {
        state.afterParty ??= { wanted: false, persons: 0 };
        state.afterParty.who = { ...state.afterParty.who, [id]: v };
        changed();
      };
      yesIn.addEventListener("change", answer(true));
      noIn.addEventListener("change", answer(false));
      return h(
        "fieldset",
        { class: "sub" },
        h("legend", { class: "qt" }, copy.rsvp.afterPartyDay(date ? dayMonth(addDays(date, 1)) : null)),
        h("div", { class: "tiles small" }, yes, no),
        errEl(`afterParty.${id}`, yesIn),
      );
    };

    // ---- obecność (z flagą poprawin: dwa pytania pod imieniem)
    for (const p of inv.people) {
      const cur = state.attendance[p.id];
      const [yes, yesIn] = tile(`att-${p.id}`, "yes", copy.rsvp.yes, cur === true);
      const [no, noIn] = tile(`att-${p.id}`, "no", copy.rsvp.no, cur === false);
      const err = errEl(`attendance.${p.id}`, yesIn);
      const group = inv.afterParty
        ? h(
            "fieldset",
            { class: "q" },
            h("legend", { class: "lab" }, p.name),
            h(
              "fieldset",
              { class: "sub" },
              h("legend", { class: "qt" }, copy.rsvp.weddingDay(date ? dayMonth(date) : null)),
              h("div", { class: "tiles" }, yes, no),
              err,
            ),
            afterPartyQuestion(p.id),
          )
        : h("fieldset", { class: "q" }, h("legend", { class: "lab" }, p.name), h("div", { class: "tiles" }, yes, no), err);
      yesIn.addEventListener("change", () => {
        state.attendance[p.id] = true;
        changed();
      });
      noIn.addEventListener("change", () => {
        state.attendance[p.id] = false;
        changed();
      });
      form.append(group);
    }

    // ---- sekcja zależna od obecności
    const extras = h("div", { class: "rsvp-extras" });
    form.append(extras);

    let companionRow: HTMLElement | null = null;
    let companionInput: HTMLInputElement | null = null;
    if (inv.plusOne) {
      const check = h("input", { type: "checkbox", name: "companion-check", class: "tile-in" });
      check.checked = state.companion != null;
      companionInput = h("input", {
        type: "text",
        name: "companion",
        id: `${idp}-companion`,
        maxlength: MAX_NAME,
        autocomplete: "off",
      });
      companionInput.value = state.companion ?? "";
      const cInput = companionInput;
      const err = errEl("companion", cInput);
      companionRow = h(
        "div",
        { class: "sub" },
        h("label", { for: cInput.id }, copy.rsvp.companionName),
        cInput,
        err,
        ...(inv.afterParty ? [afterPartyQuestion("+1")] : []),
      );
      check.addEventListener("change", () => {
        state.companion = check.checked ? cInput.value : null;
        changed();
        if (check.checked) cInput.focus();
      });
      cInput.addEventListener("input", () => {
        state.companion = cInput.value;
        changed();
      });
      extras.append(h("div", { class: "q" }, h("label", { class: "check" }, check, h("span", {}, couple ? copy.rsvp.companionCheck : copy.rsvp.companionCheckSingle)), companionRow));
    }

    // ---- autobus: dojazd i (przy kursach z panelu) powrót — wspólny kod wyboru kursu, przystanku i miejsc
    const busParts: { details: HTMLElement; sync(max: number): void }[] = [];
    const choicePart = (key: BusKey) => {
      const prefix = key === "bus" ? "bus" : "back";
      const list = coursesFor(courses, key);
      const [seatsRow, seatsSel] = select(`${prefix}-seats`, key === "bus" ? copy.rsvp.seats : copy.rsvp.backSeats);
      const hint = h("p", { class: "rsvp-hint", hidden: true });
      const details = h("div", { class: "sub" });
      let courseSel: HTMLSelectElement | null = null;
      let stopSel: HTMLSelectElement | null = null;
      let stopRow: HTMLElement | null = null;
      let shownCourse: string | null | undefined;
      if (list.length > 1) {
        const [row, sel] = select(`${prefix}-course`, copy.rsvp.course);
        courseSel = sel;
        sel.addEventListener("change", () => {
          const b = state[key];
          if (b) {
            b.course = sel.value || null;
            const c = list.find((x) => x.id === b.course);
            if (!c || !c.stops.some((s) => s.id === b.stop)) b.stop = null;
          }
          changed();
        });
        details.append(row, errEl(`${key}.course`, sel));
      }
      if (!courses ? stops.length > 0 : list.length > 0) {
        const [row, sel] = select(`${prefix}-stop`, key === "bus" ? copy.rsvp.stop : copy.rsvp.backStop);
        stopSel = sel;
        stopRow = row;
        if (!courses) {
          sel.append(h("option", { value: "" }, copy.rsvp.stopPlaceholder), ...stops.map((s) => h("option", { value: s.name }, stopLabel(s))));
          sel.value = state[key]?.stop ?? "";
        }
        sel.addEventListener("change", () => {
          const b = state[key];
          if (b) b.stop = sel.value || null;
          changed();
        });
        details.append(row, errEl(`${key}.stop`, sel));
      }
      details.append(seatsRow, hint, errEl(`${key}.seats`, seatsSel));
      seatsSel.addEventListener("change", () => {
        const b = state[key];
        if (b) b.seats = Number(seatsSel.value);
        changed();
      });
      busParts.push({
        details,
        sync(max: number) {
          const b = state[key];
          details.hidden = b?.wanted !== true;
          if (!b || !b.wanted) return;
          if (list.length === 1 && !b.course) b.course = list[0].id;
          const c = list.find((x) => x.id === b.course) ?? null;
          if (courseSel) {
            courseSel.replaceChildren(
              h("option", { value: "" }, copy.rsvp.coursePlaceholder),
              ...list.map((x, i) => {
                const full = seatCap(x, inv, key) < 1;
                const label = `${x.time ?? x.placeName ?? `Kurs ${i + 1}`}${full ? ` — ${copy.rsvp.noSeats}` : ""}`;
                return h("option", { value: x.id, disabled: full && x.id !== b.course }, label);
              }),
            );
            courseSel.value = b.course ?? "";
          }
          if (courses && stopSel && stopRow) {
            if (shownCourse !== b.course) {
              shownCourse = b.course;
              stopSel.replaceChildren(
                h("option", { value: "" }, copy.rsvp.stopPlaceholder),
                ...(c?.stops ?? []).map((s) => h("option", { value: s.id }, stopLabel(s))),
              );
            }
            stopSel.value = b.stop ?? "";
            stopRow.hidden = !c || c.stops.length === 0;
          }
          const cap = c ? seatCap(c, inv, key) : Infinity;
          const top = Math.min(max, cap);
          if (top >= 1 && (b.seats < 1 || b.seats > top)) b.seats = top;
          fillSelect(seatsSel, Math.max(0, top), b.seats);
          hint.hidden = !c || c.free === null;
          hint.textContent = c && c.free !== null ? copy.rsvp.seatsLeft(Math.max(0, cap)) : "";
        },
      });
      return details;
    };
    const busQuestion = (key: BusKey, legend: string, noText: string) => {
      const cur = state[key];
      const [yes, yesIn] = tile(key, "yes", copy.rsvp.yesShort, cur?.wanted === true);
      const [no, noIn] = tile(key, "no", noText, cur?.wanted === false);
      yesIn.addEventListener("change", () => {
        const b = state[key];
        state[key] = { wanted: true, seats: b?.seats ?? 0, ...(courses ? { course: b?.course ?? null } : {}), stop: b?.stop ?? null };
        changed();
      });
      noIn.addEventListener("change", () => {
        state[key] = courses ? { wanted: false, seats: 0, course: null, stop: null } : { wanted: false, seats: 0, stop: null };
        changed();
      });
      extras.append(
        h("fieldset", { class: "q" }, h("legend", { class: "qt" }, legend), h("div", { class: "tiles small" }, yes, no),
          errEl(`${key}.wanted`, yesIn), choicePart(key)),
      );
    };
    if (inv.bus) {
      busQuestion("bus", plural ? copy.rsvp.busQuestion : copy.rsvp.busQuestionSingle, plural ? copy.rsvp.noBus : copy.rsvp.noBusSingle);
      if (coursesFor(courses, "busBack").length) {
        busQuestion("busBack", plural ? copy.rsvp.busBackQuestion : copy.rsvp.busBackQuestionSingle,
          plural ? copy.rsvp.noBusBack : copy.rsvp.noBusBackSingle);
      }
    }

    // ---- nocleg
    let lodgingDetails: HTMLElement | null = null;
    let personsSel: HTMLSelectElement | null = null;
    if (inv.lodging) {
      const [yes, yesIn] = tile("lodging", "yes", copy.rsvp.yesShort, state.lodging?.wanted === true);
      const [no, noIn] = tile("lodging", "no", copy.rsvp.noLodging, state.lodging?.wanted === false);
      const [personsRow, pSel] = select("lodging-persons", copy.rsvp.lodgingPersons);
      personsSel = pSel;
      const lNotes = h("input", { type: "text", name: "lodging-notes", id: `${idp}-lnotes`, maxlength: MAX_NOTES });
      lNotes.value = state.lodging?.notes ?? "";
      lodgingDetails = h(
        "div",
        { class: "sub" },
        personsRow,
        errEl("lodging.persons", pSel),
        h("div", { class: "sub-row" }, h("label", { for: lNotes.id }, copy.rsvp.lodgingNotes), lNotes),
        errEl("lodging.notes", lNotes),
      );
      pSel.addEventListener("change", () => {
        if (state.lodging) state.lodging.persons = Number(pSel.value);
        changed();
      });
      lNotes.addEventListener("input", () => {
        if (state.lodging) state.lodging.notes = lNotes.value;
        changed();
      });
      yesIn.addEventListener("change", () => {
        state.lodging = { wanted: true, persons: state.lodging?.persons ?? 0, notes: lNotes.value };
        changed();
      });
      noIn.addEventListener("change", () => {
        state.lodging = { wanted: false, persons: 0, notes: "" };
        changed();
      });
      extras.append(
        h(
          "fieldset",
          { class: "q" },
          h("legend", { class: "qt" }, plural ? copy.rsvp.lodgingQuestion : copy.rsvp.lodgingQuestionSingle),
          h("div", { class: "tiles small" }, yes, no),
          errEl("lodging.wanted", yesIn),
          lodgingDetails,
        ),
      );
    }

    // ---- uwagi + wysyłka
    const notes = h("textarea", {
      name: "notes",
      id: `${idp}-notes`,
      maxlength: MAX_NOTES,
      placeholder: copy.rsvp.notesPlaceholder,
    });
    notes.value = state.notes;
    notes.addEventListener("input", () => {
      state.notes = notes.value;
      changed();
    });
    const send = h("button", { type: "submit", class: "send" }, copy.rsvp.send);
    form.append(
      h("div", { class: "q" }, h("label", { for: notes.id, class: "qt" }, copy.rsvp.notes), notes, errEl("notes", notes)),
      status,
      send,
    );

    // ---- zachowanie
    function fillSelect(sel: HTMLSelectElement, max: number, value: number): void {
      if (sel.options.length !== max) {
        sel.replaceChildren(...Array.from({ length: max }, (_, i) => h("option", { value: String(i + 1) }, String(i + 1))));
      }
      sel.value = String(value);
    }

    function sync(): void {
      const any = attendingCount(state, inv) > 0;
      extras.hidden = !any;
      if (companionRow && companionInput) companionRow.hidden = state.companion == null;
      const max = Math.max(1, maxGuests(state, inv));
      for (const part of busParts) part.sync(max);
      if (lodgingDetails && personsSel) {
        const wanted = state.lodging?.wanted === true;
        lodgingDetails.hidden = !wanted;
        if (state.lodging && wanted) {
          if (state.lodging.persons < 1 || state.lodging.persons > max) state.lodging.persons = max;
          fillSelect(personsSel, max, state.lodging.persons);
        }
      }
    }

    function showErrors(errors: Record<string, string>): HTMLElement | null {
      let first: HTMLElement | null = null;
      for (const f of fields) {
        const msg = errors[f.key];
        f.err.hidden = !msg;
        f.err.textContent = msg ?? "";
        if (msg) {
          f.err.setAttribute("data-error", "");
          f.focus.setAttribute("aria-invalid", "true");
          f.focus.closest("fieldset")?.setAttribute("data-invalid", "");
          f.focus.setAttribute("aria-describedby", f.err.id);
          first = first ?? f.focus;
        } else {
          f.err.removeAttribute("data-error");
          f.focus.removeAttribute("aria-invalid");
          f.focus.closest("fieldset")?.removeAttribute("data-invalid");
          f.focus.removeAttribute("aria-describedby");
        }
      }
      return first;
    }

    function changed(): void {
      sync();
      status.textContent = "";
      if (submittedOnce) showErrors(validate(state, inv, stopNames, courses));
    }

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (busy) return;
      submittedOnce = true;
      const errors = validate(state, inv, stopNames, courses);
      const first = showErrors(errors);
      if (first) {
        status.textContent = copy.rsvp.fixErrors;
        first.focus();
        return;
      }
      busy = true;
      send.disabled = true;
      send.setAttribute("aria-busy", "true");
      send.textContent = copy.rsvp.sending;
      status.textContent = "";
      const payload = normalize(state, inv, courses);
      api.submitRsvp(inv.code, payload).then(
        () => {
          busy = false;
          showThanks(payload);
        },
        (err: unknown) => {
          busy = false;
          if (err instanceof ApiError && err.kind === "deadline") {
            showClosed();
            return;
          }
          send.disabled = false;
          send.removeAttribute("aria-busy");
          send.textContent = copy.rsvp.send;
          status.textContent =
            err instanceof ApiError && err.message === STOP_REJECTED
              ? copy.rsvp.stopsChanged
              : err instanceof ApiError && err.message === SEATS_GONE
                ? copy.rsvp.seatsGone
                : err instanceof ApiError && (err.kind === "server" || err.kind === "forbidden")
                ? copy.sendRejected
                : copy.sendFailed;
        },
      );
    });

    sync();
    show(form);
  }

  if (isClosed(deadline, now)) showClosed();
  else showForm();
}
