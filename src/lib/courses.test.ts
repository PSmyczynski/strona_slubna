import { describe, expect, it } from "vitest";
import { busLabel, courseLoad, normalizeTransportDoc, resolveBus } from "./courses";
import type { Course, CourseStop } from "./courses";

const st = (id: string, name: string, time: string | null = null): CourseStop => ({ id, name, time, lat: null, lng: null });
const course = (o: Partial<Course> & Pick<Course, "id" | "dir">): Course => ({ time: null, seats: null, place: null, stops: [], ...o });
const doc = {
  version: 2,
  courses: [
    course({ id: "d1", dir: "there", stops: [st("w", "Wrocław, Dworzec", "14:00"), st("k", "Kąty", "14:40")] }),
    course({ id: "r1", dir: "back", time: "01:00", seats: 4, stops: [st("rk", "Kąty")] }),
  ],
};

describe("courses (lustro Logic.js)", () => {
  it("normalizeTransportDoc: stary kształt → kurs dojazdu", () => {
    expect(normalizeTransportDoc({ version: 3, stops: [st("a", "A")] })).toEqual({
      version: 3,
      courses: [{ id: "dojazd", dir: "there", time: null, seats: null, place: null, stops: [st("a", "A")] }],
    });
    expect(normalizeTransportDoc({ version: 0, stops: null })).toEqual({ version: 0, courses: null });
    expect(normalizeTransportDoc(doc)).toBe(doc);
  });
  it("busLabel", () => {
    expect(busLabel(doc.courses[0], doc.courses[0].stops[0])).toBe("14:00 · Wrocław, Dworzec");
    expect(busLabel(doc.courses[1], doc.courses[1].stops[0])).toBe("Kurs 01:00 · Kąty");
    expect(busLabel(doc.courses[1], null)).toBe("Kurs 01:00");
  });
  it("resolveBus: po id, po nazwie, lost, null", () => {
    expect(resolveBus({ wanted: true, seats: 1, course: "r1", stop: "rk" }, doc.courses, "back")?.stop?.id).toBe("rk");
    expect(resolveBus({ wanted: true, seats: 1, stop: "Kąty" }, doc.courses, "there")?.stop?.id).toBe("k");
    expect(resolveBus({ wanted: true, seats: 1, course: "d1", stop: "x" }, doc.courses, "there")?.lost).toBe(true);
    expect(resolveBus({ wanted: true, seats: 1, course: "r1", stop: "rk" }, doc.courses, "there")).toBeNull();
    expect(resolveBus({ wanted: false, seats: 0, stop: null }, doc.courses, "there")).toBeNull();
  });
  it("courseLoad: oba kierunki, bez wyjątku", () => {
    const invs = [
      { code: "A", response: { bus: { wanted: true, seats: 3, stop: "Kąty" }, busBack: { wanted: true, seats: 3, course: "r1", stop: "rk" } } },
      { code: "B", response: { bus: { wanted: true, seats: 2, course: "d1", stop: "w" } } },
      { code: "C", response: null },
    ];
    expect(courseLoad(doc.courses, invs, "B")).toEqual({ d1: 3, r1: 3 });
  });
});
