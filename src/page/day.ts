/**
 * ZAŚLEPKA do czasu scalenia — prawdziwe moduły dnia wesela pisze Task 3 (ten plik zostanie nadpisany).
 * Sygnatury jak w planie; mountSeat pobiera getDay i przy błędzie pokazuje komunikat z ponowieniem (test app.test.ts).
 */
import type { Api } from "../api/types";
import { copy } from "../copy";

export function mountSeat(el: HTMLElement, o: { api: Api; code: string; mode: "personal" | "event" }): void {
  const load = () => {
    el.textContent = "…";
    o.api.getDay(o.code).then(
      (d) => {
        el.textContent = d.mine.map((s) => `${s.name}: ${s.tableLabel} · ${s.seat + 1}`).join(", ") || "Miejsca podamy na sali";
      },
      () => {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = copy.page.retry;
        retry.addEventListener("click", load);
        el.replaceChildren("Nie możemy teraz wczytać miejsc — spróbuj za chwilę", retry);
      },
    );
  };
  load();
}

export function mountSongs(el: HTMLElement, o: { api: Api; code: string; defaultFrom: string }): void {
  el.textContent = `Prośby o piosenki (od: ${o.defaultFrom || "—"})`;
}

export function mountJam(el: HTMLElement, _o: { api: Api; code: string }): void {
  el.textContent = "Link do wspólnej muzyki pojawi się tutaj";
}
