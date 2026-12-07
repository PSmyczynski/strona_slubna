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
  const photos: Photo[] = [];
  const samples = ["ceremony-lace", "reception-hall", "flowers-paper", "candles-brick"];
  let counter = 0;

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
      return [...photos];
    },
    async uploadPhoto(_code, file) {
      await delay();
      const name = samples[counter % samples.length];
      const photo: Photo = {
        id: `mock-${++counter}`,
        thumbUrl: `${base()}img/${name}-828.webp`,
        fullUrl: `${base()}img/${name}-1920.webp`,
        author: file.author,
        createdAt: new Date().toISOString(),
      };
      photos.push(photo);
      return photo;
    },
  };
}
