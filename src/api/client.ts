import { ApiError } from "./types";
import type { Api, ApiErrorKind, DayInfo, Invitation, Photo } from "./types";
import { createCall, UPLOAD_TIMEOUT_MS } from "./transport";
import type { Reply } from "./transport";

const DRIVE = "https://drive.google.com";

/** Zaplecze zwraca same { id, author, createdAt } — adresy miniatur składamy tu (krótsza lista w cache zaplecza). */
export function drivePhoto(raw: Record<string, unknown>): Photo {
  const id = String(raw.id ?? "");
  const enc = encodeURIComponent(id);
  const str = (v: unknown, fallback: string) => (typeof v === "string" && v ? v : fallback);
  return {
    id,
    author: String(raw.author ?? ""),
    createdAt: String(raw.createdAt ?? ""),
    thumbUrl: str(raw.thumbUrl, `${DRIVE}/thumbnail?id=${enc}&sz=w600`),
    fullUrl: str(raw.fullUrl, `${DRIVE}/thumbnail?id=${enc}&sz=w2000`),
    downloadUrl: str(raw.downloadUrl, `${DRIVE}/uc?export=download&id=${enc}`),
    ...(typeof raw.deleteToken === "string" && raw.deleteToken ? { deleteToken: raw.deleteToken } : {}),
  };
}

/** Losowy klucz wysyłki (ponowienie po zerwanym połączeniu nie tworzy duplikatu na Dysku). */
function newUploadId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

export { ApiError };
export type { Api, DayInfo, Invitation, Photo, RsvpResponse } from "./types";

function errorKind(error: string): ApiErrorKind {
  if (error === "deadline") return "deadline";
  if (error === "forbidden") return "forbidden";
  return "server";
}

/** Brak adresu API w produkcji: każde wywołanie kończy się błędem, więc strona pokazuje „API nie odpowiada”. */
function unavailableApi(): Api {
  const fail = (): Promise<never> => Promise.reject(new ApiError("server", "Brak apiUrl"));
  return { getInvitation: fail, submitRsvp: fail, listPhotos: fail, uploadPhoto: fail, deletePhoto: fail, getDay: fail, requestSong: fail };
}

/** Atrapa ładowana dynamicznie — tylko w trybie deweloperskim (nie trafia do wersji produkcyjnej). */
function lazyMockApi(): Api {
  const mock = import("./mock").then((m) => m.createMockApi());
  return {
    getInvitation: async (...a) => (await mock).getInvitation(...a),
    submitRsvp: async (...a) => (await mock).submitRsvp(...a),
    listPhotos: async (...a) => (await mock).listPhotos(...a),
    uploadPhoto: async (...a) => (await mock).uploadPhoto(...a),
    deletePhoto: async (...a) => (await mock).deletePhoto(...a),
    getDay: async (...a) => (await mock).getDay(...a),
    requestSong: async (...a) => (await mock).requestSong(...a),
  };
}

/** allowMock = false pozwala przetestować ścieżkę produkcyjną (w produkcji gałąź z atrapą jest wycinana przez bundler). */
export function createApi(apiUrl: string | null, fetchImpl?: typeof fetch, allowMock = true): Api {
  if (apiUrl === null) {
    if (import.meta.env.DEV && allowMock) return lazyMockApi();
    return unavailableApi();
  }
  const call = createCall(fetchImpl, (kind, message) => new ApiError(kind, message));

  const query = (action: string, code: string) =>
    `${apiUrl}?action=${action}&code=${encodeURIComponent(code)}`;

  const post = (body: unknown, timeoutMs?: number) =>
    call(
      apiUrl,
      {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
      },
      timeoutMs,
    );

  function unwrap(r: Reply): Record<string, unknown> {
    if (!r.ok) throw new ApiError(errorKind(r.error), r.message ?? r.error);
    return r;
  }

  return {
    async getInvitation(code) {
      const r = await call(query("invitation", code));
      if (!r.ok && r.error === "not_found") return null;
      return unwrap(r).invitation as Invitation;
    },
    async submitRsvp(code, response) {
      const r = unwrap(await post({ action: "rsvp", code, response }));
      return { ok: true as const, submittedAt: String(r.submittedAt ?? new Date().toISOString()) };
    },
    async listPhotos(code) {
      const photos = unwrap(await call(query("photos", code))).photos;
      return Array.isArray(photos) ? photos.map((p) => drivePhoto(p as Record<string, unknown>)) : [];
    },
    async uploadPhoto(code, file) {
      const body = { action: "photo", code, base64: file.base64, mime: file.mime, author: file.author, uploadId: newUploadId() };
      let reply: Reply;
      try {
        reply = await post(body, UPLOAD_TIMEOUT_MS);
      } catch (err) {
        // zerwane połączenie / limit czasu: zdjęcie mogło już dojść — ten sam uploadId nie zrobi duplikatu
        if (!(err instanceof ApiError) || err.kind !== "network") throw err;
        reply = await post(body, UPLOAD_TIMEOUT_MS);
      }
      return drivePhoto(unwrap(reply).photo as Record<string, unknown>);
    },
    async deletePhoto(code, id, token) {
      const r = await post({ action: "photoDelete", code, id, token });
      if (!r.ok && r.error === "not_found") return; // już usunięte
      unwrap(r);
    },
    async getDay(code) {
      return unwrap(await call(query("day", code))).day as DayInfo;
    },
    async requestSong(code, s) {
      unwrap(await post({ action: "song", code, song: s.song, from: s.from }));
    },
  };
}
