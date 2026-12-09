import { h } from "../admin/dom";
import type { DjSong } from "./api";

const time = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });
};

/** Lista próśb: niezagrane od najnowszych, pod nimi zagrane (też od najnowszych), wyszarzone. */
export function renderSongs(root: HTMLElement, songs: DjSong[], onMark: (id: string, played: boolean) => void): void {
  if (songs.length === 0) {
    root.replaceChildren(h("p", { class: "dj-empty" }, "Na razie brak próśb."));
    return;
  }
  const sorted = [...songs].sort((a, b) => Number(a.played) - Number(b.played) || b.createdAt.localeCompare(a.createdAt));
  root.replaceChildren(h("ol", { class: "dj-list" }, ...sorted.map((s) => {
    const li = h("li", { class: s.played ? "dj-song is-played" : "dj-song" },
      h("div", { class: "dj-song__text" },
        h("p", { class: "dj-song__title" }, s.song),
        h("p", { class: "dj-song__meta" }, [time(s.createdAt), s.from].filter(Boolean).join(" · "))),
      h("button", { type: "button", class: "dj-btn", onclick: () => onMark(s.id, !s.played) }, s.played ? "Cofnij" : "Zagrane"));
    li.dataset.id = s.id;
    return li;
  })));
}
