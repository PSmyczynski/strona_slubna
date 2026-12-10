/** Przykładowy plan sali dla atrap API (tylko tryb deweloperski). */
import type { Hall } from "../api/types";

export function sampleHall(): Hall {
  return {
    imageId: null,
    aspect: 1.6,
    tables: [
      { id: "t1", label: "1", shape: "round", x: 0.25, y: 0.35, size: 0.14, rotated: false, seats: 8 },
      { id: "t2", label: "2", shape: "round", x: 0.5, y: 0.35, size: 0.14, rotated: false, seats: 8 },
      { id: "t3", label: "Para Młoda", shape: "rect", x: 0.5, y: 0.78, size: 0.3, rotated: false, seats: 10 },
    ],
    markers: [
      { id: "m1", kind: "main", label: "", x: 0.06, y: 0.9 },
      { id: "m2", kind: "dj", label: "", x: 0.88, y: 0.15 },
      { id: "m3", kind: "other", label: "Fotobudka", x: 0.9, y: 0.75 },
    ],
  };
}
