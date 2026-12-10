import { AdminError } from "./types";
import { busLabel } from "../lib/courses";
import type { AdminApi, AdminInvitation, AdminInvitationInput, AdminSettings, HallDoc, HistoryEntry, PlannerDoc, TransportDoc } from "./types";
import { sampleHall } from "../dev/sample-hall";

// Atrapa panelu (apiUrl === null): przyjmuje DOWOLNE hasło o długości >= 12. Żadnego hasła w kodzie.
const MIN_PASSWORD = 12;
const delay = () => new Promise<void>((r) => setTimeout(r, 150 + Math.random() * 150));
const slots = (...n: string[]): string[] => [...n, ...Array<string>(8 - n.length).fill("")];
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function sample(): { invitations: AdminInvitation[]; history: Map<string, HistoryEntry[]> } {
  const inv = (i: Partial<AdminInvitation> & Pick<AdminInvitation, "code" | "envelopeName" | "slots">): AdminInvitation => ({
    plusOne: false, bus: false, lodging: false, notes: "", response: null, respondedAt: null, ...i,
  });
  const invitations: AdminInvitation[] = [
    inv({ // będą, z autobusem i przystankiem, z osobą towarzyszącą
      code: "K7M2PQX", envelopeName: "Kochani Anna i Marek", slots: slots("Anna Kowalska", "Marek Kowalski"),
      plusOne: true, bus: true, lodging: true, afterParty: true, respondedAt: "2027-03-14T18:20:00Z",
      response: { attendance: { p1: true, p2: true }, companion: "Kasia Nowicka",
        bus: { wanted: true, seats: 3, stop: "Oleśnica" }, lodging: { wanted: true, persons: 3, notes: "Prosimy o dostawkę dla Kasi" },
        afterParty: { wanted: true, persons: 3 }, notes: "Nie możemy się doczekać!", submittedAt: "2027-03-14T18:20:00Z" },
    }),
    inv({ // nie będą
      code: "ABCD234", envelopeName: "Droga Ewo", slots: slots("Ewa Wiśniewska"), respondedAt: "2027-03-02T09:05:00Z",
      response: { attendance: { p1: false }, companion: null, bus: null, lodging: null,
        notes: "Niestety będę za granicą, ściskam mocno.", submittedAt: "2027-03-02T09:05:00Z" },
    }),
    inv({ // bez odpowiedzi
      code: "FGHJKL2", envelopeName: "Kochani Państwo Zielińscy", slots: slots("Barbara Zielińska", "Janusz Zieliński", "Zofia Zielińska"),
      bus: true,
    }),
    inv({ // autobus bez przystanku
      code: "LMNPQR3", envelopeName: "Łukasz z osobą towarzyszącą", slots: slots("Łukasz Kamiński"), plusOne: true, bus: true,
      respondedAt: "2027-04-01T12:00:00Z",
      response: { attendance: { p1: true }, companion: null, bus: { wanted: true, seats: 1, stop: null },
        lodging: null, notes: "", submittedAt: "2027-04-01T12:00:00Z" },
    }),
    inv({ // nocleg z uwagami
      code: "STUVWX4", envelopeName: "Ciocia Basia i Wujek Zbyszek", slots: slots("Barbara Mazur", "Zbigniew Mazur"),
      bus: true, lodging: true, afterParty: true, notes: "Wujek ma problem ze schodami", respondedAt: "2027-03-20T20:41:00Z",
      response: { attendance: { p1: true, p2: true }, companion: null, bus: { wanted: false, seats: 0, stop: null },
        lodging: { wanted: true, persons: 2, notes: "Pokój na parterze, wujek ma problem ze schodami" },
        notes: "Dojedziemy własnym samochodem.", submittedAt: "2027-03-20T20:41:00Z" },
    }),
    inv({ // odpowiedź częściowa: jedna osoba będzie, druga nie
      code: "YZ23456", envelopeName: "Kochani Kasia i Tomek", slots: slots("Katarzyna Lis", "Tomasz Lis"), respondedAt: "2027-04-10T07:30:00Z",
      response: { attendance: { p1: true, p2: false }, companion: null, bus: null, lodging: null,
        notes: "Tomek niestety ma dyżur.", submittedAt: "2027-04-10T07:30:00Z" },
    }),
  ];
  const history = new Map<string, HistoryEntry[]>();
  history.set("K7M2PQX", [
    { submittedAt: "2027-03-14T18:20:00Z", response: invitations[0].response! },
    { submittedAt: "2027-03-10T08:00:00Z", response: { ...invitations[0].response!, companion: null,
      bus: { wanted: false, seats: 0, stop: null }, lodging: null, notes: "", submittedAt: "2027-03-10T08:00:00Z" } },
  ]);
  for (const i of invitations) if (i.response && !history.has(i.code)) history.set(i.code, [{ submittedAt: i.respondedAt!, response: i.response }]);
  return { invitations, history };
}

export function createMockAdminApi(): AdminApi {
  const { invitations, history } = sample();
  const tokens = new Set<string>();
  // przykładowe rozsadzenie: dwie osoby + odmowa (krzesło oznaczone „nie będzie”)
  let hallDoc: HallDoc = { hall: sampleHall(), version: 1, assignments: {
    "K7M2PQX:p1": { table: "t1", seat: 0 }, "K7M2PQX:p2": { table: "t1", seat: 1 }, "ABCD234:p1": { table: "t2", seat: 0 } } };
  const settings: AdminSettings = { jamUrl: null, djKey: "DJ23456789AB", weddingDateSet: true };
  let plannerDoc: PlannerDoc = { budget: null, items: [], tasks: [], version: 0 };
  let transportDoc: TransportDoc = { version: 0, courses: null };
  let driverKey: string | null = null;
  const auth = (token: string) => { if (!tokens.has(token)) throw new AdminError("unauthorized"); };
  const newCode = (): string => {
    for (;;) {
      const c = Array.from({ length: 7 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
      if (!invitations.some((i) => i.code === c)) return c;
    }
  };

  return {
    async login(password) {
      await delay();
      if (password.length < MIN_PASSWORD) throw new AdminError("unauthorized");
      const token = "mock-" + Math.random().toString(36).slice(2);
      tokens.add(token);
      return { token, expiresAt: Date.now() + 14 * 24 * 3600 * 1000 };
    },
    async list(token) {
      await delay();
      auth(token);
      return { invitations: structuredClone(invitations), eventCode: "STOL2345", generatedAt: new Date().toISOString() };
    },
    async save(token, input: AdminInvitationInput) {
      await delay();
      auth(token);
      if (!input.envelopeName.trim()) throw new AdminError("invalid", "Podaj nazwę na kopercie");
      if (input.slots.length !== 8 || input.slots.every((s) => !s.trim())) throw new AdminError("invalid", "Dodaj co najmniej jedną osobę");
      const existing = input.code ? invitations.find((i) => i.code === input.code) : undefined;
      if (input.code && !existing) throw new AdminError("not_found");
      if (existing) {
        Object.assign(existing, { ...input, code: existing.code });
        return structuredClone(existing);
      }
      const created: AdminInvitation = { ...input, code: newCode(), response: null, respondedAt: null };
      invitations.push(created);
      return structuredClone(created);
    },
    async remove(token, code) {
      await delay();
      auth(token);
      const i = invitations.findIndex((x) => x.code === code);
      if (i < 0) throw new AdminError("not_found");
      invitations.splice(i, 1);
    },
    async history(token, code) {
      await delay();
      auth(token);
      return structuredClone(history.get(code) ?? []);
    },
    async hallGet(token) {
      await delay();
      auth(token);
      return structuredClone(hallDoc);
    },
    async hallSave(token, doc) {
      await delay();
      auth(token);
      if (doc.version !== hallDoc.version) throw new AdminError("conflict");
      hallDoc = { ...structuredClone(doc), version: doc.version + 1 };
      return structuredClone(hallDoc);
    },
    async hallImage(token) {
      await delay();
      auth(token);
      return { imageId: "mock-hall" };
    },
    async settingsGet(token) {
      await delay();
      auth(token);
      return { ...settings };
    },
    async settingsSave(token, s) {
      await delay();
      auth(token);
      settings.jamUrl = s.jamUrl;
      return { ...settings };
    },
    async plannerGet(token) {
      await delay();
      auth(token);
      return structuredClone(plannerDoc);
    },
    async plannerSave(token, doc) {
      await delay();
      auth(token);
      if (doc.version !== plannerDoc.version) throw new AdminError("conflict");
      plannerDoc = { ...structuredClone(doc), version: doc.version + 1 };
      return structuredClone(plannerDoc);
    },
    async transportGet(token) {
      await delay();
      auth(token);
      return { doc: structuredClone(transportDoc), driverKey };
    },
    async transportSave(token, doc) {
      await delay();
      auth(token);
      if (doc.version !== transportDoc.version) throw new AdminError("conflict");
      transportDoc = { version: doc.version + 1, courses: structuredClone(doc.courses) };
      return structuredClone(transportDoc);
    },
    async busMove(token, m) {
      await delay();
      auth(token);
      // ta sama reguła co applyBusMove w apps-script/Logic.js (bez limitu miejsc)
      const inv = invitations.find((i) => i.code === m.code);
      const r = inv?.response;
      const course = transportDoc.courses?.find((c) => c.id === m.course && c.dir === m.dir);
      const stop = course?.stops.find((s) => s.id === m.stop) ?? null;
      const key = m.dir === "there" ? "bus" : "busBack";
      const base = r?.[key]?.wanted ? r[key] : m.dir === "back" && r?.bus?.wanted ? r.bus : null;
      if (!inv || !r || !course || (m.stop ? !stop : course.stops.length > 0) || !base) throw new AdminError("invalid", "Nie da się przenieść");
      const at = new Date().toISOString();
      inv.response = { ...structuredClone(r), [key]: { wanted: true, seats: base.seats, course: course.id, stop: stop?.id ?? null,
        label: busLabel(course, stop) }, movedBy: "panel", submittedAt: at };
      inv.respondedAt = at;
      history.set(inv.code, [{ submittedAt: at, response: inv.response }, ...(history.get(inv.code) ?? [])]);
    },
    async driverKeyNew(token) {
      await delay();
      auth(token);
      driverKey = Array.from({ length: 12 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
      return driverKey;
    },
  };
}
