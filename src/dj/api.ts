import { createCall } from "../api/transport";

export interface DjSong { id: string; song: string; from: string; createdAt: string; played: boolean }

export type DjErrorKind = "forbidden" | "network" | "server";
export class DjError extends Error {
  constructor(public kind: DjErrorKind, message?: string) {
    super(message ?? kind);
  }
}

export interface DjApi {
  list(key: string): Promise<DjSong[]>;
  mark(key: string, id: string, played: boolean): Promise<void>;
}

/** Atrapa ładowana dynamicznie — tylko w trybie deweloperskim (nie trafia do wersji produkcyjnej). */
function lazyMockDjApi(): DjApi {
  const mock = import("./mock").then((m) => m.createMockDjApi());
  return {
    list: async (...a) => (await mock).list(...a),
    mark: async (...a) => (await mock).mark(...a),
  };
}

export function createDjApi(apiUrl: string | null, fetchImpl?: typeof fetch): DjApi {
  if (apiUrl === null) {
    if (import.meta.env.DEV) return lazyMockDjApi();
    const fail = (): Promise<never> => Promise.reject(new DjError("server", "Brak apiUrl"));
    return { list: fail, mark: fail };
  }
  const call = createCall(fetchImpl, (kind, message) => new DjError(kind, message));

  async function op(name: string, params: Record<string, unknown>): Promise<Record<string, unknown>> {
    const r = await call(apiUrl as string, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "dj", op: name, ...params }),
    });
    if (!r.ok) throw new DjError(r.error === "forbidden" ? "forbidden" : "server", r.message ?? r.error);
    return r;
  }

  return {
    async list(key) {
      return (await op("list", { key })).songs as DjSong[];
    },
    async mark(key, id, played) {
      await op("mark", { key, id, played });
    },
  };
}
