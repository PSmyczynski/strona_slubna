import { DriverError } from "./api";
import type { DriverApi, DriverCourse, DriverEntry } from "./api";

// Atrapa strony kierowcy (apiUrl === null): klucz „ZLY” udaje zły link, każdy inny jest dobry.
const delay = () => new Promise<void>((r) => setTimeout(r, 150 + Math.random() * 150));

export function createMockDriverApi(): DriverApi {
  const entries: DriverEntry[] = [
    { kind: "stop", id: "a", name: "Wrocław, Dworzec Główny (od ul. Suchej)", time: "14:00", lat: 51.0989, lng: 17.0364, seats: 7,
      who: [{ name: "Kochani Anna i Marek", seats: 2 }, { name: "Rodzina Kowalskich", seats: 4 }, { name: "Droga Ewo", seats: 1 }] },
    { kind: "stop", id: "b", name: "Kąty Wrocławskie, Rynek", time: "14:40", lat: null, lng: null, seats: 2,
      who: [{ name: "Państwo Nowakowie", seats: 2 }] },
    { kind: "unknown", id: null, name: "Rynek w Kątach", time: null, lat: null, lng: null, seats: 1, who: [{ name: "Wujek Janusz", seats: 1 }] },
    { kind: "none", id: null, name: null, time: null, lat: null, lng: null, seats: 2, who: [{ name: "Ola i Tomek", seats: 2 }] },
  ];
  const courses: DriverCourse[] = [
    { course: { id: "d1", dir: "there", time: "13:30", seats: 50, place: null }, entries },
    { course: { id: "r1", dir: "back", time: "01:00", seats: 30, place: null }, entries: [
      { kind: "stop", id: "rk", name: "Kąty Wrocławskie, Rynek", time: "01:25", lat: null, lng: null, seats: 2, who: [{ name: "Państwo Nowakowie", seats: 2 }] },
      { kind: "stop", id: "rw", name: "Wrocław, Dworzec Główny", time: "01:50", lat: 51.0989, lng: 17.0364, seats: 3,
        who: [{ name: "Kochani Anna i Marek", seats: 2 }, { name: "Droga Ewo", seats: 1 }] },
    ] },
    { course: { id: "r2", dir: "back", time: "04:00", seats: 30, place: null }, entries: [
      { kind: "stop", id: "rw2", name: "Wrocław, Dworzec Główny", time: "04:40", lat: 51.0989, lng: 17.0364, seats: 4, who: [{ name: "Rodzina Kowalskich", seats: 4 }] },
    ] },
  ];
  return {
    async list(key) {
      await delay();
      if (key === "ZLY") throw new DriverError("forbidden");
      return structuredClone(courses);
    },
  };
}
