import "./dj.css";
import { h } from "../admin/dom";
import { DjError, createDjApi } from "./api";
import type { DjApi, DjSong } from "./api";
import { renderSongs } from "./view";

const REFRESH_MS = 20_000;

const message = (root: HTMLElement, text: string) =>
  root.replaceChildren(h("p", { class: "dj-message", role: "alert" }, text));

export function mountDj(root: HTMLElement, api: DjApi, search: string): void {
  const key = new URLSearchParams(search).get("k")?.trim();
  if (!key) return message(root, "Brak klucza DJ-a");

  const status = h("p", { class: "dj-status", role: "status" });
  const listEl = h("div", { class: "dj-songs" });
  root.replaceChildren(h("header", { class: "dj-head" }, h("h1", {}, "Prośby o piosenki"), status), listEl);

  let songs: DjSong[] | null = null;
  let gen = 0; // odpowiedź listy sprzed kliknięcia nie nadpisuje świeżego oznaczenia
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };

  const show = () => { if (songs) renderSongs(listEl, songs, onMark); };
  const offline = () => { status.textContent = "brak połączenia"; };

  function fail(e: unknown) {
    if (e instanceof DjError && e.kind === "forbidden") {
      stop();
      message(root, "Nieprawidłowy link DJ-a");
    } else offline();
  }

  async function load() {
    const my = ++gen;
    try {
      const fresh = await api.list(key as string);
      if (my !== gen) return;
      songs = fresh;
      status.textContent = "";
      show();
    } catch (e) {
      if (my === gen) fail(e);
    }
  }

  function onMark(id: string, played: boolean) {
    const s = songs?.find((x) => x.id === id);
    if (!s) return;
    gen++;
    s.played = played;
    show();
    api.mark(key as string, id, played).then(load, (e) => {
      s.played = !played;
      show();
      fail(e);
    });
  }

  function onVisible() { if (!document.hidden) void load(); }

  document.addEventListener("visibilitychange", onVisible);
  timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
  void load();
}

// Wejście strony /dj/ (nie uruchamia się w testach — tam mountDj wywołują same testy).
if (!import.meta.env?.VITEST) {
  void (async () => {
    const { config } = await import("../config");
    const root = document.querySelector<HTMLElement>("#dj");
    if (!root) return;
    const apiUrl = config.apiUrl ?? null;
    if (apiUrl === null && !import.meta.env.DEV) message(root, "Strona nie jest jeszcze podłączona.");
    else mountDj(root, createDjApi(apiUrl), location.search);
  })();
}
