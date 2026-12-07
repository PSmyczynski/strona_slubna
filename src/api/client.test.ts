import { describe, it, expect, vi, afterEach } from "vitest";
import { createApi, ApiError } from "./client";
import type { Invitation, RsvpResponse } from "./types";

const inv: Invitation = {
  code: "K7M2PQX", envelopeName: "Test", people: [{ id: "p1", name: "A" }],
  plusOne: false, bus: false, lodging: false, response: null,
};
const resp: RsvpResponse = { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "" };
const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.useRealTimers());

describe("createApi z fetch", () => {
  it("getInvitation zwraca zaproszenie i buduje URL GET", async () => {
    const f = vi.fn((_u: string) => json({ ok: true, invitation: inv }));
    const api = createApi("https://x/exec", f as unknown as typeof fetch);
    expect(await api.getInvitation("K7M2PQX")).toEqual(inv);
    expect(f.mock.calls[0][0]).toBe("https://x/exec?action=invitation&code=K7M2PQX");
  });
  it("not_found -> null", async () => {
    const api = createApi("https://x", (() => json({ ok: false, error: "not_found" })) as unknown as typeof fetch);
    expect(await api.getInvitation("K7M2PQX")).toBeNull();
  });
  it("TypeError -> network", async () => {
    const api = createApi("https://x", (() => Promise.reject(new TypeError("fail"))) as unknown as typeof fetch);
    await expect(api.getInvitation("K7M2PQX")).rejects.toMatchObject({ kind: "network" });
  });
  it("deadline -> ApiError deadline", async () => {
    const api = createApi("https://x", (() => json({ ok: false, error: "deadline" })) as unknown as typeof fetch);
    const p = api.submitRsvp("K7M2PQX", resp);
    await expect(p).rejects.toBeInstanceOf(ApiError);
    await expect(p).rejects.toMatchObject({ kind: "deadline" });
  });
  it("mapuje forbidden, rate_limited, HTTP 500 i nie-JSON", async () => {
    const mk = (r: Promise<Response>) => createApi("https://x", (() => r) as unknown as typeof fetch);
    await expect(mk(json({ ok: false, error: "forbidden" })).listPhotos("K")).rejects.toMatchObject({ kind: "forbidden" });
    await expect(mk(json({ ok: false, error: "rate_limited" })).listPhotos("K")).rejects.toMatchObject({ kind: "server" });
    await expect(mk(json({}, 500)).listPhotos("K")).rejects.toMatchObject({ kind: "server" });
    await expect(mk(Promise.resolve(new Response("<html>"))).listPhotos("K")).rejects.toMatchObject({ kind: "server" });
  });
  it("POST z Content-Type text/plain i treścią JSON", async () => {
    const f = vi.fn(() => json({ ok: true, submittedAt: "2026-01-01T00:00:00Z" }));
    const api = createApi("https://x", f as unknown as typeof fetch);
    await api.submitRsvp("K7M2PQX", resp);
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("text/plain;charset=utf-8");
    expect(JSON.parse(init.body as string)).toEqual({ action: "rsvp", code: "K7M2PQX", response: resp });
  });
  it("timeout 15 s -> network", async () => {
    vi.useFakeTimers();
    const f = (_u: string, init?: RequestInit) =>
      new Promise<Response>((_, rej) =>
        init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))));
    const api = createApi("https://x", f as unknown as typeof fetch);
    const p = api.getInvitation("K7M2PQX");
    const assertion = expect(p).rejects.toMatchObject({ kind: "network" });
    await vi.advanceTimersByTimeAsync(15_000);
    await assertion;
  });
});

describe("createApi(null) atrapa", () => {
  it("zwraca zaproszenia testowe", async () => {
    const api = createApi(null);
    const i = await api.getInvitation("K7M2PQX");
    expect(i?.people).toHaveLength(2);
    expect(i?.plusOne && i.bus && i.lodging).toBe(true);
    const j = await api.getInvitation("ABCD234");
    expect(j?.people).toHaveLength(1);
    expect(await api.getInvitation("ZZZZZZZ")).toBeNull();
  });
  it("zapamiętuje odpowiedź i zdjęcia", async () => {
    const api = createApi(null);
    const r = await api.submitRsvp("ABCD234", resp);
    expect(r.ok).toBe(true);
    expect((await api.getInvitation("ABCD234"))?.response?.attendance).toEqual({ p1: true });
    const before = (await api.listPhotos("ABCD234")).length;
    const p = await api.uploadPhoto("ABCD234", { base64: "AAAA", mime: "image/jpeg", author: "Ala" });
    expect(p.author).toBe("Ala");
    expect((await api.listPhotos("ABCD234")).length).toBe(before + 1);
  });
});

describe("createApi(null) bez atrapy (produkcja)", () => {
  it("wszystkie wywołania kończą się ApiError server (strona pokazuje „API nie odpowiada”)", async () => {
    const api = createApi(null, undefined, false);
    await expect(api.getInvitation("K7M2PQX")).rejects.toMatchObject({ kind: "server" });
    await expect(api.listPhotos("K7M2PQX")).rejects.toMatchObject({ kind: "server" });
    await expect(api.submitRsvp("K7M2PQX", resp)).rejects.toMatchObject({ kind: "server" });
    await expect(api.uploadPhoto("K7M2PQX", { base64: "AAAA", mime: "image/jpeg", author: "A" })).rejects.toBeInstanceOf(ApiError);
  });
});
