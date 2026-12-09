/** Moduły dnia wesela i poprawin: moje miejsce / wyszukiwarka + plan sali, prośby o piosenki, Spotify Jam. */
import "./day.css";
import { ApiError, type Api, type DayInfo, type Hall, type Seat } from "../api/types";
import { dayCopy as t } from "./day-copy";
import { renderHall } from "./hall-view";

/** Ile podpowiedzi pokazuje wyszukiwarka. */
const MAX_HITS = 8;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(cls: string, text: string, type: "button" | "submit" = "button"): HTMLButtonElement {
  const b = h("button", cls, text);
  b.type = type;
  return b;
}

function head(kicker: string, title: string, lead?: string): HTMLElement {
  const e = h("header", "day__head");
  e.append(h("p", "day__kicker", kicker), h("h2", "day__title", title));
  if (lead) e.append(h("p", "day__lead", lead));
  return e;
}

/** Jedno zapytanie na kod (miejsce i Jam dzielą odpowiedź); po błędzie wpis znika, więc ponowienie pyta serwer. */
const cache = new WeakMap<Api, Map<string, Promise<DayInfo>>>();
function loadDay(api: Api, code: string): Promise<DayInfo> {
  let byCode = cache.get(api);
  if (!byCode) cache.set(api, (byCode = new Map()));
  const m = byCode;
  let p = m.get(code);
  if (!p) {
    p = api.getDay(code);
    m.set(code, p);
    p.catch(() => m.delete(code));
  }
  return p;
}

/** Wczytuje dane dnia do `box`; przy błędzie komunikat + „Spróbuj ponownie”. */
function withDay(box: HTMLElement, api: Api, code: string, loadError: string, render: (d: DayInfo) => void): void {
  const load = () => {
    box.replaceChildren(h("p", "day__info", t.loading));
    loadDay(api, code).then(
      (d) => {
        box.replaceChildren();
        render(d);
      },
      () => {
        const retry = button("day__btn", t.retry);
        retry.addEventListener("click", load);
        box.replaceChildren(h("p", "day__info", loadError), retry);
      },
    );
  };
  load();
}

const norm = (s: string) =>
  s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();

/** Wyszukiwarka gości: bez polskich znaków i wielkości liter, od 2 znaków, najwyżej 8 wyników. */
export function matchGuests(dir: Seat[], q: string): Seat[] {
  const n = norm(q);
  if (n.length < 2) return [];
  return dir.filter((s) => norm(s.name).includes(n)).slice(0, MAX_HITS);
}

function seatLine(s: Seat): HTMLElement[] {
  return [h("span", "day__name", s.name), h("span", "day__place", t.seat.place(s.tableLabel, s.seat))];
}

/** Lista „osoba — stół · krzesło” i plan z wyróżnionymi krzesłami. */
function places(seats: Seat[], hall: Hall | null): HTMLElement[] {
  const list = h("ul", "day__seats");
  for (const s of seats) {
    const li = h("li");
    li.append(...seatLine(s));
    list.append(li);
  }
  if (!hall) return [list];
  const plan = h("div", "day__plan");
  plan.append(renderHall(hall, seats));
  return [list, plan];
}

function search(body: HTMLElement, dir: Seat[], hall: Hall | null): void {
  const field = h("label", "day__field");
  const input = h("input");
  input.type = "search";
  input.autocomplete = "off";
  input.placeholder = t.seat.searchPlaceholder;
  field.append(h("span", "day__label", t.seat.searchLabel), input);
  const hits = h("ul", "day__hits");
  const result = h("div", "day__result");
  result.setAttribute("aria-live", "polite");
  input.addEventListener("input", () => {
    const found = matchGuests(dir, input.value);
    hits.replaceChildren(
      ...found.map((s) => {
        const b = button("day__hit", "");
        b.append(...seatLine(s));
        b.addEventListener("click", () => {
          input.value = s.name;
          hits.replaceChildren();
          result.replaceChildren(...places([s], hall));
        });
        const li = h("li");
        li.append(b);
        return li;
      }),
    );
    if (found.length === 0 && norm(input.value).length >= 2) hits.append(h("li", "day__info", t.seat.noHits));
  });
  body.append(field, hits, result);
}

/** „Twoje miejsce” (kod osobisty) albo wyszukiwarka (kod wydarzenia z QR) + plan sali. */
export function mountSeat(el: HTMLElement, o: { api: Api; code: string; mode: "personal" | "event" }): void {
  const root = h("div", "day");
  const body = h("div", "day__body");
  root.append(head(t.seat.kicker, o.mode === "event" ? t.seat.searchTitle : t.seat.title), body);
  el.replaceChildren(root);
  withDay(body, o.api, o.code, t.seat.loadError, (d) => {
    if (o.mode === "event" && d.directory) search(body, d.directory, d.hall);
    else if (o.mode === "personal" && d.mine.length > 0) body.append(...places(d.mine, d.hall));
    else body.append(h("p", "day__info", t.seat.noSeat));
  });
}

/** Prośba o piosenkę dla DJ-a; po wysłaniu pole utworu się czyści, można wysłać kolejną. */
export function mountSongs(el: HTMLElement, o: { api: Api; code: string; defaultFrom: string }): void {
  const root = h("div", "day");
  const form = h("form", "day__form");
  form.noValidate = true;
  const songIn = h("input");
  songIn.type = "text";
  songIn.maxLength = 200;
  songIn.autocomplete = "off";
  songIn.placeholder = t.songs.songPlaceholder;
  const fromIn = h("input");
  fromIn.type = "text";
  fromIn.maxLength = 40;
  fromIn.autocomplete = "name";
  fromIn.value = o.defaultFrom.slice(0, fromIn.maxLength);
  const songField = h("label", "day__field");
  songField.append(h("span", "day__label", t.songs.songLabel), songIn);
  const fromField = h("label", "day__field");
  fromField.append(h("span", "day__label", t.songs.fromLabel), fromIn);
  const send = button("day__btn", t.songs.send, "submit");
  const status = h("p", "day__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  form.append(songField, fromField, send, status);
  root.append(head(t.songs.kicker, t.songs.title, t.songs.lead), form);
  el.replaceChildren(root);

  const say = (text: string, ok: boolean) => {
    status.textContent = text;
    status.dataset.ok = String(ok);
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    const song = songIn.value.trim();
    if (!song) {
      say(t.songs.empty, false);
      songIn.focus();
      return;
    }
    send.disabled = true;
    say(t.songs.sending, true);
    try {
      await o.api.requestSong(o.code, { song, from: fromIn.value.trim() });
      songIn.value = "";
      say(t.songs.sent, true);
    } catch (err) {
      say(err instanceof ApiError && err.kind === "forbidden" ? t.songs.forbidden : t.songs.failed, false);
    } finally {
      send.disabled = false;
    }
  });
}

/** Przycisk do Spotify Jam (link z panelu) w sekcji poprawin. */
export function mountJam(el: HTMLElement, o: { api: Api; code: string }): void {
  const root = h("div", "day-jam");
  el.replaceChildren(root);
  withDay(root, o.api, o.code, t.jam.loadError, (d) => {
    // tylko https: link pochodzi z serwera, ale nie wstawiamy do href niczego w rodzaju javascript:
    if (!d.jamUrl || !/^https:\/\//i.test(d.jamUrl)) {
      root.append(h("p", "day__info", t.jam.none));
      return;
    }
    const a = h("a", "day__btn day__btn--jam", t.jam.button);
    a.href = d.jamUrl;
    a.target = "_blank";
    a.rel = "noopener";
    root.append(a, h("p", "day__note", t.jam.how));
  });
}
