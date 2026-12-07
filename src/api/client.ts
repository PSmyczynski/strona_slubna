import { ApiError } from "./types";
import type { Api, ApiErrorKind, Invitation, Photo } from "./types";
import { createCall } from "./transport";
import type { Reply } from "./transport";

export { ApiError };
export type { Api, Invitation, Photo, RsvpResponse } from "./types";

function errorKind(error: string): ApiErrorKind {
  if (error === "deadline") return "deadline";
  if (error === "forbidden") return "forbidden";
  return "server";
}

/** Brak adresu API w produkcji: każde wywołanie kończy się błędem, więc strona pokazuje „API nie odpowiada”. */
function unavailableApi(): Api {
  const fail = (): Promise<never> => Promise.reject(new ApiError("server", "Brak apiUrl"));
  return { getInvitation: fail, submitRsvp: fail, listPhotos: fail, uploadPhoto: fail };
}

/** Atrapa ładowana dynamicznie — tylko w trybie deweloperskim (nie trafia do wersji produkcyjnej). */
function lazyMockApi(): Api {
  const mock = import("./mock").then((m) => m.createMockApi());
  return {
    getInvitation: async (...a) => (await mock).getInvitation(...a),
    submitRsvp: async (...a) => (await mock).submitRsvp(...a),
    listPhotos: async (...a) => (await mock).listPhotos(...a),
    uploadPhoto: async (...a) => (await mock).uploadPhoto(...a),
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

  const post = (body: unknown) =>
    call(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
    });

  function unwrap(r: Reply): Record<string, unknown> {
    if (!r.ok) throw new ApiError(errorKind(r.error), r.error);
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
      return unwrap(await call(query("photos", code))).photos as Photo[];
    },
    async uploadPhoto(code, file) {
      const r = unwrap(
        await post({ action: "photo", code, base64: file.base64, mime: file.mime, author: file.author }),
      );
      return r.photo as Photo;
    },
  };
}
