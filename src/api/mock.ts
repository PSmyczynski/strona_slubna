import { ApiError } from "./types";
import type { Api, Invitation, Photo, RsvpResponse } from "./types";

const delay = () => new Promise<void>((r) => setTimeout(r, 300 + Math.random() * 300));

const base = (): string => {
  const b = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
  return b.endsWith("/") ? b : b + "/";
};

export function createMockApi(): Api {
  const invitations = new Map<string, Invitation>([
    ["K7M2PQX", {
      code: "K7M2PQX", envelopeName: "Kochani Anna i Marek",
      people: [{ id: "p1", name: "Anna" }, { id: "p2", name: "Marek" }],
      plusOne: true, bus: true, lodging: true, response: null,
    }],
    ["ABCD234", {
      code: "ABCD234", envelopeName: "Droga Ewo",
      people: [{ id: "p1", name: "Ewa" }],
      plusOne: false, bus: false, lodging: false, response: null,
    }],
  ]);
  const samples = ["ceremony-lace", "reception-hall", "flowers-paper", "candles-brick"];
  const tokens = new Map<string, string>();
  let counter = 0;
  const mkPhoto = (name: string, author: string, createdAt: string): Photo => ({
    id: `mock-${++counter}`,
    thumbUrl: `${base()}img/${name}-828.webp`,
    fullUrl: `${base()}img/${name}-1920.webp`,
    downloadUrl: `${base()}img/${name}-1920.webp`,
    author,
    createdAt,
  });
  // przykładowa galeria (54 zdjęcia > jedna porcja siatki), żeby dało się sprawdzić „Pokaż więcej” i przewijanie
  const authors = ["Kasia ze stolika 5", "Wujek Zbyszek", "Ola", "", "Marek i Ania"];
  const photos: Photo[] = Array.from({ length: 54 }, (_, i) =>
    mkPhoto(samples[i % samples.length], authors[i % authors.length], new Date(Date.UTC(2028, 7, 18, 22, 0) - i * 240_000).toISOString()),
  );

  const get = (code: string) => invitations.get(code.toUpperCase());

  return {
    async getInvitation(code) {
      await delay();
      const i = get(code);
      return i ? structuredClone(i) : null;
    },
    async submitRsvp(code, r: RsvpResponse) {
      await delay();
      const i = get(code);
      if (!i) throw new ApiError("server", "not_found");
      const submittedAt = new Date().toISOString();
      i.response = { ...structuredClone(r), submittedAt };
      return { ok: true as const, submittedAt };
    },
    async listPhotos() {
      await delay();
      return photos.map((p) => ({ ...p }));
    },
    async uploadPhoto(_code, file) {
      await delay();
      const photo = mkPhoto(samples[counter % samples.length], file.author, new Date().toISOString());
      photos.unshift(photo);
      const deleteToken = `tok-${photo.id}`;
      tokens.set(photo.id, deleteToken);
      return { ...photo, deleteToken };
    },
    async deletePhoto(_code, id, token) {
      await delay();
      if (tokens.get(id) !== token) throw new ApiError("forbidden", "forbidden");
      const i = photos.findIndex((p) => p.id === id);
      if (i >= 0) photos.splice(i, 1);
      tokens.delete(id);
    },
  };
}
