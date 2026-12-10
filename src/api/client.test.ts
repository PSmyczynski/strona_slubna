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
  it("komunikat serwera trafia do ApiError (np. „Wybierz przystanek z listy”)", async () => {
    const api = createApi("https://x", (() => json({ ok: false, error: "server", message: "Wybierz przystanek z listy" })) as unknown as typeof fetch);
    await expect(api.submitRsvp("K7M2PQX", resp)).rejects.toMatchObject({ kind: "server", message: "Wybierz przystanek z listy" });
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

describe("zdjęcia (prawdziwe API)", () => {
  const body = (f: ReturnType<typeof vi.fn>, i = 0) =>
    JSON.parse(((f.mock.calls[i] as unknown as [string, RequestInit])[1].body as string));
  const file = { base64: "AAAA", mime: "image/jpeg" as const, author: "Ala" };

  it("listPhotos: krótkie wpisy z zaplecza -> adresy miniatury, powiększenia i pobrania z Dysku", async () => {
    const f = vi.fn(() => json({ ok: true, photos: [{ id: "abc_1", author: "Ala", createdAt: "2028-08-18T12:00:00.000Z" }] }));
    const api = createApi("https://x", f as unknown as typeof fetch);
    expect(await api.listPhotos("WESELE28")).toEqual([{
      id: "abc_1", author: "Ala", createdAt: "2028-08-18T12:00:00.000Z",
      thumbUrl: "https://drive.google.com/thumbnail?id=abc_1&sz=w600",
      fullUrl: "https://drive.google.com/thumbnail?id=abc_1&sz=w2000",
      downloadUrl: "https://drive.google.com/uc?export=download&id=abc_1",
    }]);
  });
  it("uploadPhoto: wysyła losowy uploadId i zwraca token usunięcia", async () => {
    const f = vi.fn(() => json({ ok: true, photo: { id: "n1", author: "Ala", createdAt: "2028-08-18T12:00:00.000Z", deleteToken: "t".repeat(64) } }));
    const api = createApi("https://x", f as unknown as typeof fetch);
    const p = await api.uploadPhoto("WESELE28", file);
    expect(p).toMatchObject({ id: "n1", deleteToken: "t".repeat(64), thumbUrl: expect.stringContaining("id=n1") });
    const sent = body(f);
    expect(sent).toMatchObject({ action: "photo", code: "WESELE28", base64: "AAAA", mime: "image/jpeg", author: "Ala" });
    expect(sent.uploadId).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
  it("uploadPhoto: czeka do 60 s (wolne łącze na sali), nie 15 s", async () => {
    vi.useFakeTimers();
    let aborted = false;
    const f = (_u: string, init?: RequestInit) =>
      new Promise<Response>((res, rej) => {
        init?.signal?.addEventListener("abort", () => ((aborted = true), rej(new DOMException("aborted", "AbortError"))));
        setTimeout(() => res(new Response(JSON.stringify({ ok: true, photo: { id: "n1", author: "", createdAt: "" } }))), 40_000);
      });
    const api = createApi("https://x", f as unknown as typeof fetch);
    const p = api.uploadPhoto("WESELE28", file);
    await vi.advanceTimersByTimeAsync(40_000);
    await expect(p).resolves.toMatchObject({ id: "n1" });
    expect(aborted).toBe(false);
  });
  it("uploadPhoto: po zerwanym połączeniu ponawia raz z tym samym uploadId", async () => {
    let n = 0;
    const f = vi.fn(() => (++n === 1 ? Promise.reject(new TypeError("offline")) : json({ ok: true, photo: { id: "n1", author: "", createdAt: "" } })));
    const api = createApi("https://x", f as unknown as typeof fetch);
    await expect(api.uploadPhoto("WESELE28", file)).resolves.toMatchObject({ id: "n1" });
    expect(f).toHaveBeenCalledTimes(2);
    expect(body(f, 1).uploadId).toBe(body(f, 0).uploadId);
  });
  it("uploadPhoto: dwa zerwania -> network; błąd zaplecza (np. forbidden) bez ponawiania", async () => {
    const down = vi.fn(() => Promise.reject(new TypeError("offline")));
    await expect(createApi("https://x", down as unknown as typeof fetch).uploadPhoto("W", file)).rejects.toMatchObject({ kind: "network" });
    expect(down).toHaveBeenCalledTimes(2);
    const no = vi.fn(() => json({ ok: false, error: "forbidden" }));
    await expect(createApi("https://x", no as unknown as typeof fetch).uploadPhoto("W", file)).rejects.toMatchObject({ kind: "forbidden" });
    expect(no).toHaveBeenCalledTimes(1);
  });
  it("deletePhoto: POST photoDelete z id i tokenem; not_found = już usunięte (sukces); forbidden -> ApiError", async () => {
    const f = vi.fn(() => json({ ok: true }));
    await createApi("https://x", f as unknown as typeof fetch).deletePhoto("WESELE28", "n1", "tok");
    expect(body(f)).toEqual({ action: "photoDelete", code: "WESELE28", id: "n1", token: "tok" });
    const gone = (() => json({ ok: false, error: "not_found" })) as unknown as typeof fetch;
    await expect(createApi("https://x", gone).deletePhoto("W", "n1", "tok")).resolves.toBeUndefined();
    const no = (() => json({ ok: false, error: "forbidden" })) as unknown as typeof fetch;
    await expect(createApi("https://x", no).deletePhoto("W", "n1", "tok")).rejects.toMatchObject({ kind: "forbidden" });
  });
});

describe("createApi(null) atrapa", () => {
  it("zdjęcia z atrapy: token usunięcia przy wysyłce, usunięcie znika z listy", async () => {
    const api = createApi(null);
    const p = await api.uploadPhoto("ABCD234", { base64: "AAAA", mime: "image/jpeg", author: "Ala" });
    expect(p.deleteToken).toEqual(expect.any(String));
    expect(p.downloadUrl).toEqual(expect.any(String));
    expect((await api.listPhotos("ABCD234")).some((x) => x.id === p.id)).toBe(true);
    await api.deletePhoto("ABCD234", p.id, p.deleteToken!);
    expect((await api.listPhotos("ABCD234")).some((x) => x.id === p.id)).toBe(false);
    expect((await api.listPhotos("ABCD234")).every((x) => x.deleteToken === undefined)).toBe(true);
  });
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
    await expect(api.deletePhoto("K7M2PQX", "x", "t")).rejects.toBeInstanceOf(ApiError);
  });
});
