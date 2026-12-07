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
