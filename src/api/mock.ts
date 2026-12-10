import { ApiError } from "./types";
import type { Api, Invitation, Photo, RsvpResponse, Seat } from "./types";
import { sampleHall } from "../dev/sample-hall";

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
      plusOne: true, bus: true, lodging: true, afterParty: true, response: null,
      transport: { courses: [
        { id: "d1", dir: "there", time: null, seats: null, free: null, placeName: null,
          stops: [{ id: "w", name: "Wrocław, Dworzec Główny (od ul. Suchej)", time: "14:00" }, { id: "k", name: "Kąty Wrocławskie, Rynek", time: "14:40" }] },
        { id: "r1", dir: "back", time: "01:00", seats: 50, free: 12, placeName: null,
          stops: [{ id: "rk", name: "Kąty Wrocławskie, Rynek", time: null }, { id: "rw", name: "Wrocław, Dworzec Główny", time: null }] },
        { id: "r2", dir: "back", time: "04:00", seats: 50, free: 0, placeName: null, stops: [{ id: "rw2", name: "Wrocław, Dworzec Główny", time: null }] },
      ] },
    }],
    ["ABCD234", {
      code: "ABCD234", envelopeName: "Droga Ewo",
      people: [{ id: "p1", name: "Ewa" }],
      plusOne: false, bus: false, lodging: false, response: null,
    }],
  ]);
  const samples = ["foxglove", "hollyhock", "peonies", "daisies"];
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
    async getDay(code) {
      await delay();
      const hall = sampleHall();
      const label = (id: string) => hall.tables.find((t) => t.id === id)?.label ?? id;
      const seat = (name: string, table: string, n: number): Seat => ({ name, table, tableLabel: label(table), seat: n });
      const all = [seat("Anna", "t1", 0), seat("Marek", "t1", 1), seat("Ewa", "t2", 4), seat("Łukasz Kowalski", "t3", 2)];
      const jamUrl = "https://open.spotify.com/socialsession/przyklad";
      if (code.toUpperCase() === "K7M2PQX") return { hall, mine: all.slice(0, 2), directory: null, jamUrl };
      if (code.toUpperCase() === "ABCD234") return { hall, mine: [all[2]], directory: null, jamUrl };
      return { hall, mine: [], directory: all, jamUrl };   // kod wydarzenia (QR na stołach)
    },
    async requestSong(_code, s) {
      await delay();
      if (!s.song.trim()) throw new ApiError("server", "invalid");
    },
  };
}
