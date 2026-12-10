import "./driver.css";
import { h } from "../admin/dom";
import { DriverError, createDriverApi } from "./api";
import type { DriverApi } from "./api";
import { renderRoute } from "./view";
import type { DriverConfig } from "./view";

const message = (root: HTMLElement, text: string) =>
  root.replaceChildren(h("p", { class: "drv-message", role: "alert" }, text));

/** Strona kierowcy — bez automatycznego odświeżania (kierowca jedzie), tylko przycisk „Odśwież”. */
export function mountDriver(root: HTMLElement, api: DriverApi, search: string, cfg: DriverConfig): void {
  const key = new URLSearchParams(search).get("k")?.trim();
  if (!key) return message(root, "Brak klucza kierowcy");

  const status = h("p", { class: "drv-status", role: "status" });
  const body = h("div", { class: "drv-body" });
  const day = cfg.date.split("-").reverse().join(".");
  root.replaceChildren(h("header", { class: "drv-head" }, h("h1", {}, `Autobus na ślub · ${day}`), status), body);

  async function load() {
    status.textContent = "wczytywanie…";
    try {
      const courses = await api.list(key as string);
      status.textContent = "";
      renderRoute(body, courses, cfg, () => void load());
    } catch (e) {
      if (e instanceof DriverError && e.kind === "forbidden") message(root, "Nieprawidłowy link kierowcy");
      else status.textContent = "brak połączenia";
    }
  }
  void load();
}

// Wejście strony /kierowca/ (nie uruchamia się w testach — tam mountDriver wywołują same testy).
if (!import.meta.env?.VITEST) {
  void (async () => {
    const { config } = await import("../config");
    const root = document.querySelector<HTMLElement>("#driver");
    if (!root) return;
    const apiUrl = config.apiUrl ?? null;
    if (apiUrl === null && !import.meta.env.DEV) message(root, "Strona nie jest jeszcze podłączona.");
    else mountDriver(root, createDriverApi(apiUrl), location.search, config);
  })();
}
