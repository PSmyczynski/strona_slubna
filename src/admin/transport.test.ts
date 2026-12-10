import { describe, expect, it } from "vitest";
import { backUnknown, courseGroups, driverLink, parsePlace, starterCourses } from "./transport";
import type { AdminInvitation, Course, TransportDoc, TransportStop } from "./types";
import type { RsvpResponse } from "../api/types";

describe("parsePlace", () => {
  it.each([
    ["51.0989, 17.0364", { lat: 51.0989, lng: 17.0364 }],
    ["51.0989,17.0364", { lat: 51.0989, lng: 17.0364 }],
    ["https://www.google.com/maps/@51.1,17.03,15z", { lat: 51.1, lng: 17.03 }],
    ["https://maps.google.com/?q=51.1,17.03", { lat: 51.1, lng: 17.03 }],
    ["https://www.google.com/maps/search/?api=1&query=51.1%2C17.03", { lat: 51.1, lng: 17.03 }],
    ["https://maps.app.goo.gl/abc", "short-link"],
    ["https://goo.gl/maps/abc", "short-link"],
    ["Rynek", "invalid"],
    ["95, 17", "invalid"],
    ["  ", null],
  ])("%s", (text, want) => expect(parsePlace(text)).toEqual(want));
});

const stop = (id: string, name: string, time: string | null = null): TransportStop => ({ id, name, time, lat: null, lng: null });
const course = (o: Partial<Course> & Pick<Course, "id" | "dir">): Course => ({ time: null, seats: null, place: null, stops: [], ...o });
const doc: TransportDoc = { version: 1, courses: [
  course({ id: "d1", dir: "there", seats: 10, stops: [stop("a", "A", "14:00"), stop("b", "B")] }),
  course({ id: "r1", dir: "back", time: "01:00", stops: [stop("rk", "Kąty")] }),
] };
const invite = (code: string, response: Partial<RsvpResponse> | null): AdminInvitation =>
  ({ code, envelopeName: code, response: response && { attendance: {}, companion: null, bus: null, lodging: null, notes: "", ...response } }) as unknown as AdminInvitation;

describe("courseGroups", () => {
  it("sekcje kursów jak driverManifest: przystanki, spoza listy, bez przystanku; zajętość; spoza transportu na końcu", () => {
    const g = courseGroups(doc, [
      invite("Kowalscy", { bus: { wanted: true, seats: 2, stop: "A" }, busBack: { wanted: true, seats: 2, course: "r1", stop: "rk" } }),
      invite("Nowak", { bus: { wanted: true, seats: 1, course: "d1", stop: "zniknal", label: "13:00 · Stary" } }),
      invite("Lis", { bus: { wanted: true, seats: 3, course: "d1", stop: null } }),
      invite("Wilk", { bus: { wanted: true, seats: 1, course: "usuniety", stop: "x", label: "Dojazd · Las" } }),
      invite("Nie", { bus: { wanted: false, seats: 0, stop: null } }),
      invite("Brak", null),
    ]);
    expect(g.map((x) => [x.course?.id ?? null, x.load])).toEqual([["d1", 6], ["r1", 2], [null, 1]]);
    expect(g[0].groups.map((x) => [x.kind, x.name, x.seats])).toEqual([["stop", "A", 2], ["stop", "B", 0], ["unknown", "13:00 · Stary", 1], ["none", null, 3]]);
    expect(g[0].groups[0].who).toEqual([{ code: "Kowalscy", name: "Kowalscy", seats: 2 }]);
    expect(g[0].groups[0].stop?.id).toBe("a");
    expect(g[2].groups.map((x) => [x.kind, x.name])).toEqual([["unknown", "Dojazd · Las"]]);
  });
  it("transport niezapisany → jedna sekcja spoza transportu (gdy ktoś jedzie)", () => {
    expect(courseGroups({ version: 0, courses: null }, [])).toEqual([]);
    expect(courseGroups({ version: 0, courses: null }, [invite("K", { bus: { wanted: true, seats: 1, stop: "A" } })])[0].course).toBeNull();
  });
});

describe("backUnknown", () => {
  it("jadą na ślub, nie odpowiadali o powrót — tylko gdy są kursy powrotu", () => {
    const invs = [
      invite("Stary", { bus: { wanted: true, seats: 2, stop: "A" } }),
      invite("Odpowiedział", { bus: { wanted: true, seats: 1, stop: "A" }, busBack: { wanted: false, seats: 0, course: null, stop: null } }),
      invite("Nie jedzie", { bus: { wanted: false, seats: 0, stop: null } }),
    ];
    expect(backUnknown(doc, invs)).toEqual([{ code: "Stary", name: "Stary", seats: 2 }]);
    expect(backUnknown({ version: 1, courses: [doc.courses![0]] }, invs)).toEqual([]);
  });
});

describe("starterCourses i driverLink", () => {
  it("starterCourses: jeden kurs dojazdu z nazwami z configu", () => {
    let i = 0;
    expect(starterCourses(["A", "B"], () => "s" + ++i)).toEqual([course({ id: "s1", dir: "there", stops: [stop("s2", "A"), stop("s3", "B")] })]);
  });
  it("driverLink koduje klucz", () =>
    expect(driverLink("https://wesele.example", "AB C")).toBe("https://wesele.example/kierowca/?k=AB%20C"));
});
