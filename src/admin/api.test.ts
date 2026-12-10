import { describe, it, expect, vi } from "vitest";
import { createAdminApi, adminApiAvailable, AdminError } from "./api";

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const mk = (r: () => Promise<Response>) => createAdminApi("https://x/exec", vi.fn(r) as unknown as typeof fetch);

describe("createAdminApi", () => {
  it("unauthorized -> AdminError(unauthorized)", async () => {
    const p = mk(() => json({ ok: false, error: "unauthorized" })).list("t");
    await expect(p).rejects.toBeInstanceOf(AdminError);
    await expect(p).rejects.toMatchObject({ kind: "unauthorized" });
  });
  it("rate_limited, server", async () => {
    await expect(mk(() => json({ ok: false, error: "rate_limited" })).login("x")).rejects.toMatchObject({ kind: "rate_limited" });
    await expect(mk(() => json({ ok: false, error: "boom" })).list("t")).rejects.toMatchObject({ kind: "server" });
    await expect(mk(() => json({}, 500)).list("t")).rejects.toMatchObject({ kind: "server" });
  });
  it("błąd sieci -> network", async () => {
    await expect(mk(() => Promise.reject(new TypeError("x"))).list("t")).rejects.toMatchObject({ kind: "network" });
  });
  it("invalid przenosi message", async () => {
    const p = mk(() => json({ ok: false, error: "invalid", message: "Podaj nazwę" })).save("t", {
      envelopeName: "", slots: Array(8).fill(""), plusOne: false, bus: false, lodging: false, notes: "" });
    await expect(p).rejects.toMatchObject({ kind: "invalid", message: "Podaj nazwę" });
  });
  it("żądanie: POST text/plain, cache no-store, token w ciele (nie w URL)", async () => {
    const f = vi.fn(() => json({ ok: true, invitations: [], eventCode: null, generatedAt: "t" }));
    const api = createAdminApi("https://x/exec", f as unknown as typeof fetch);
    await api.list("sekret");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x/exec");
    expect(init.cache).toBe("no-store");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ action: "admin", op: "list", token: "sekret" });
  });
  it("login, history, remove mapują odpowiedzi", async () => {
    expect(await mk(() => json({ ok: true, token: "T", expiresAt: 9 })).login("p")).toEqual({ token: "T", expiresAt: 9 });
    expect(await mk(() => json({ ok: true, responses: [{ submittedAt: "a", response: {} }] })).history("t", "C")).toHaveLength(1);
    await expect(mk(() => json({ ok: true })).remove("t", "C")).resolves.toBeUndefined();
  });
  it("atrapa (apiUrl null): hasło < 12 znaków odrzucone, ≥ 12 przyjęte", async () => {
    const api = createAdminApi(null);
    await expect(api.login("krotkie")).rejects.toMatchObject({ kind: "unauthorized" });
    const { token } = await api.login("x".repeat(12));
    const { invitations } = await api.list(token);
    expect(invitations).toHaveLength(6);
    await expect(api.list("zly")).rejects.toMatchObject({ kind: "unauthorized" });
  });
  it("planer: plannerSave wysyła dokument i zwraca doc; conflict -> AdminError(conflict)", async () => {
    const doc = { budget: null, items: [], tasks: [], version: 3 };
    const f = vi.fn(() => json({ ok: true, doc: { ...doc, version: 4 } }));
    const api = createAdminApi("https://x/exec", f as unknown as typeof fetch);
    expect((await api.plannerSave("T", doc)).version).toBe(4);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ action: "admin", op: "plannerSave", token: "T", doc });
    await expect(mk(() => json({ ok: false, error: "conflict" })).plannerSave("T", doc)).rejects.toMatchObject({ kind: "conflict" });
    expect(await mk(() => json({ ok: true, doc })).plannerGet("T")).toEqual(doc);
  });
  it("atrapa: planer pusty na start, zapis na starej wersji -> conflict", async () => {
    const api = createAdminApi(null);
    const { token } = await api.login("x".repeat(12));
    const d = await api.plannerGet(token);
    expect(d).toEqual({ budget: null, items: [], tasks: [], version: 0 });
    expect((await api.plannerSave(token, { ...d, budget: 100 })).version).toBe(1);
    await expect(api.plannerSave(token, d)).rejects.toMatchObject({ kind: "conflict" });
  });
});

describe("transport", () => {
  it("transportGet/transportSave/driverKeyNew — protokół; conflict -> AdminError(conflict)", async () => {
    const doc = { version: 2, courses: [{ id: "d1", dir: "there" as const, time: null, seats: null, place: null, stops: [{ id: "a", name: "A", time: null, lat: null, lng: null }] }] };
    const f = vi.fn(() => json({ ok: true, doc: { ...doc, version: 3 } }));
    const api = createAdminApi("https://x/exec", f as unknown as typeof fetch);
    expect((await api.transportSave("T", doc)).version).toBe(3);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ action: "admin", op: "transportSave", token: "T", doc });
    await expect(mk(() => json({ ok: false, error: "conflict" })).transportSave("T", doc)).rejects.toMatchObject({ kind: "conflict" });
    expect(await mk(() => json({ ok: true, doc, driverKey: "K" })).transportGet("T")).toEqual({ doc, driverKey: "K" });
    expect(await mk(() => json({ ok: true, driverKey: "NOWY" })).driverKeyNew("T")).toBe("NOWY");
    // stary zapis z serwera (same przystanki) → kurs dojazdu
    const old = await mk(() => json({ ok: true, doc: { version: 4, stops: [] }, driverKey: null })).transportGet("T");
    expect(old.doc.courses?.[0]).toMatchObject({ id: "dojazd", dir: "there" });
    const g = vi.fn(() => json({ ok: true }));
    await createAdminApi("https://x/exec", g as unknown as typeof fetch).busMove("T", { code: "K", dir: "back", course: "r1", stop: null });
    const [, init2] = g.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init2.body))).toEqual({ action: "admin", op: "busMove", token: "T", code: "K", dir: "back", course: "r1", stop: null });
  });
  it("atrapa: pusty transport, wersje, nowy klucz", async () => {
    const api = createAdminApi(null);
    const { token } = await api.login("x".repeat(12));
    expect(await api.transportGet(token)).toEqual({ doc: { version: 0, courses: null }, driverKey: null });
    const saved = await api.transportSave(token, { version: 0, courses: [] });
    expect(saved).toEqual({ version: 1, courses: [] });
    await expect(api.transportSave(token, { version: 0, courses: [] })).rejects.toMatchObject({ kind: "conflict" });
    const k1 = await api.driverKeyNew(token);
    const k2 = await api.driverKeyNew(token);
    expect(k1).not.toBe(k2);
    expect((await api.transportGet(token)).driverKey).toBe(k2);
  });
});

describe("atrapa: busMove", () => {
  it("przenosi gościa, dopisuje historię z movedBy; błąd bez autobusu", async () => {
    const api = createAdminApi(null);
    const { token } = await api.login("x".repeat(12));
    await api.transportSave(token, { version: 0, courses: [
      { id: "d1", dir: "there", time: null, seats: null, place: null, stops: [{ id: "o", name: "Oleśnica", time: "14:00", lat: null, lng: null }] },
      { id: "r1", dir: "back", time: "01:00", seats: null, place: null, stops: [{ id: "rk", name: "Kąty", time: null, lat: null, lng: null }] },
    ] });
    await api.busMove(token, { code: "K7M2PQX", dir: "back", course: "r1", stop: "rk" });
    const inv = (await api.list(token)).invitations.find((i) => i.code === "K7M2PQX")!;
    expect(inv.response?.busBack).toEqual({ wanted: true, seats: 3, course: "r1", stop: "rk", label: "Kurs 01:00 · Kąty" });
    expect((await api.history(token, "K7M2PQX"))[0].response.movedBy).toBe("panel");
    await expect(api.busMove(token, { code: "ABCD234", dir: "there", course: "d1", stop: "o" })).rejects.toMatchObject({ kind: "invalid" });
  });
});

describe("createAdminApi(null) bez atrapy (produkcja)", () => {
  it("login kończy się błędem server, nigdy sukcesem", async () => {
    const api = createAdminApi(null, undefined, false);
    await expect(api.login("x".repeat(12))).rejects.toMatchObject({ kind: "server" });
    await expect(api.list("t")).rejects.toMatchObject({ kind: "server" });
  });
  it("adminApiAvailable: adres lub tryb deweloperski + zgoda na atrapę", () => {
    expect(adminApiAvailable("https://x/exec", false)).toBe(true);
    expect(adminApiAvailable(null, false)).toBe(false);
    expect(adminApiAvailable(null)).toBe(true); // vitest działa w trybie DEV
  });
});
