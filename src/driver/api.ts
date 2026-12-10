import { createCall } from "../api/transport";

/** Punkt trasy z serwera (driverManifest w apps-script/Logic.js). */
export interface DriverEntry {
  kind: "stop" | "unknown" | "none";
  id: string | null;
  /** null = bez przystanku */
  name: string | null;
  time: string | null;
  lat: number | null;
  lng: number | null;
  seats: number;
  who: { name: string; seats: number }[];
}
export type DriverErrorKind = "forbidden" | "network" | "server";
export class DriverError extends Error {
  constructor(public kind: DriverErrorKind, message?: string) {
    super(message ?? kind);
  }
}
export interface DriverApi {
  list(key: string): Promise<DriverEntry[]>;
}

/** Atrapa ładowana dynamicznie — tylko w trybie deweloperskim (nie trafia do wersji produkcyjnej). */
function lazyMockDriverApi(): DriverApi {
  const mock = import("./mock").then((m) => m.createMockDriverApi());
  return { list: async (...a) => (await mock).list(...a) };
}

export function createDriverApi(apiUrl: string | null, fetchImpl?: typeof fetch): DriverApi {
  if (apiUrl === null) {
    if (import.meta.env.DEV) return lazyMockDriverApi();
    return { list: () => Promise.reject(new DriverError("server", "Brak apiUrl")) };
  }
  const call = createCall(fetchImpl, (kind, message) => new DriverError(kind, message));
  return {
    async list(key) {
      const r = await call(apiUrl, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "driver", key }),
      });
      if (!r.ok) throw new DriverError(r.error === "forbidden" ? "forbidden" : "server", r.message ?? r.error);
      return r.stops as DriverEntry[];
    },
  };
}
