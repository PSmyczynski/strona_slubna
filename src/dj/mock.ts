import { DjError } from "./api";
import type { DjApi, DjSong } from "./api";

// Atrapa strony DJ-a (apiUrl === null): klucz „ZLY” udaje zły link, każdy inny jest dobry.
const delay = () => new Promise<void>((r) => setTimeout(r, 150 + Math.random() * 150));

export function createMockDjApi(): DjApi {
  const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const songs: DjSong[] = [
    { id: "s1", song: "Bajm — Biała armia", from: "Ania i Marek", createdAt: at(95), played: true },
    { id: "s2", song: "Dawid Podsiadło — Małomiasteczkowy", from: "Kasia", createdAt: at(60), played: false },
    { id: "s3", song: "Golec uOrkiestra — Ściernisco", from: "Wujek Janusz", createdAt: at(41), played: false },
    { id: "s4", song: "Perfect — Autobiografia", from: "", createdAt: at(22), played: false },
    { id: "s5", song: "Sanah — Szampan", from: "Zosia (stół 3)", createdAt: at(4), played: false },
  ];
  const check = (key: string) => { if (key === "ZLY") throw new DjError("forbidden"); };
  return {
    async list(key) {
      await delay();
      check(key);
      return songs.map((s) => ({ ...s }));
    },
    async mark(key, id, played) {
      await delay();
      check(key);
      const s = songs.find((x) => x.id === id);
      if (s) s.played = played;
    },
  };
}
