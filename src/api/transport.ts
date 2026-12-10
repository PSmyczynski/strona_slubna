export const TIMEOUT_MS = 15_000;
/** Wysyłka zdjęcia: ~1 MB przez słabe LTE na sali + zapis na Dysk potrafi trwać dłużej niż zwykłe zapytanie. */
export const UPLOAD_TIMEOUT_MS = 60_000;

export type Reply = { ok: true; [k: string]: unknown } | { ok: false; error: string; message?: string };

export type TransportFailure = "network" | "server";

/** Wspólny transport JSON (limit czasu, błędy sieci/HTTP/JSON). Błędy tworzy przekazana fabryka. */
export function createCall(
  fetchImpl: typeof fetch | undefined,
  fail: (kind: TransportFailure, message?: string) => Error,
): (url: string, init?: RequestInit, timeoutMs?: number) => Promise<Reply> {
  const doFetch: typeof fetch = fetchImpl ?? ((...a) => fetch(...a));
  return async function call(url, init, timeoutMs = TIMEOUT_MS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await doFetch(url, { ...init, signal: ctrl.signal });
    } catch {
      throw fail("network");
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw fail("server", `HTTP ${res.status}`);
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw fail("server", "invalid JSON");
    }
    if (!data || typeof data !== "object" || typeof (data as Reply).ok !== "boolean") {
      throw fail("server", "invalid response");
    }
    return data as Reply;
  };
}
