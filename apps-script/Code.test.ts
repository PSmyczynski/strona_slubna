import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { resolve } from "node:path";
import { createHash, createHmac, randomUUID } from "node:crypto";

type Row = unknown[];
function setup(props: Record<string, string> = {}) {
  const inv: Row[] = [
    ["Kod", "Na kopercie", "Osoba 1", "Osoba 2", "Osoba 3", "Osoba 4", "Osoba 5", "Osoba 6", "Osoba 7", "Osoba 8", "+1", "Autobus", "Nocleg", "Link", "Notatki", "Usunięte"],
    ["ABC2345", "Kowalscy", "Anna", "Tomek", "", "", "", "", "", "", "", "TAK", "TAK", "", "sekret", ""],
    ["DEL9999", "Usunięci", "Ewa", "", "", "", "", "", "", "", "", "", "", "", "", "2027-05-01"],
  ];
  const resp: Row[] = [["Czas", "Kod", "Zaproszenie", "Obecni", "Nieobecni", "Os", "Bus", "M", "P", "N", "ON", "UN", "U", "Aktualna", "JSON"]];
  /** Odczyty zakładek (getValues) — sprawdza, że galeria nie czyta arkusza zaproszeń bez potrzeby. */
  const reads: Record<string, number> = {};
  /** setNumberFormat na zakładce: „zakres=format” (Piosenki: C:D jako tekst) */
  const formats: Record<string, string> = {};
  const mkSheet = (rows: Row[], name = "") => ({
    getLastRow: () => rows.length,
    getDataRange: () => ({ getValues: () => ((reads[name] = (reads[name] ?? 0) + 1), rows) }),
    getRange: (r: number, c: number, n = 1, w = 1) => ({
      getValues: () => ((reads[name] = (reads[name] ?? 0) + 1), rows.slice(r - 1, r - 1 + n).map((x) => x.slice(c - 1, c - 1 + w))),
      setValues: (v: Row[]) => v.forEach((x, i) => x.forEach((y, j) => (rows[r - 1 + i][c - 1 + j] = y))),
      getValue: () => rows[r - 1]?.[c - 1] ?? "", // tylko A1 planu sali
      setValue: (v: unknown) => void ((rows[r - 1] ??= [])[c - 1] = v),
      setNumberFormat: (f: string) => void (formats[name] = `${String(r)}=${f}`),
    }),
    appendRow: (x: Row) => void rows.push(x),
  });
  /** Zakładka „Zdjęcia” powstaje dopiero przy pierwszym zdjęciu (insertSheet) albo z menu. */
  const sheets: { photos: Row[] | null; tabs: Record<string, Row[]> } = { photos: null, tabs: {} };
  const dates = { today: "2028-01-01" };
  const folders: any[] = [];
  const drive: any[] = [];
  const cache = new Map<string, string>();
  const expiry = new Map<string, number>();
  const clock = { now: 1_800_000_000_000 }; // wielokrotność 600000 = początek okna 10 min
  const alive = (k: string) => cache.has(k) && (expiry.get(k) ?? Infinity) > clock.now;
  const driveListings = { n: 0 };
  const cachePut = (k: string, v: string, ttl?: number) => {
    if (v.length > 100 * 1024) throw new Error("CacheService: wartość > 100 KB");
    cache.set(k, v);
    if (ttl) expiry.set(k, clock.now + ttl * 1000); else expiry.delete(k);
  };
  const sandbox: any = {
    module: undefined,
    console,
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (s: string) => ({ s, setMimeType() { return this; } }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n: string) =>
          n === "Zaproszenia" ? mkSheet(inv, n) : n === "Odpowiedzi" ? mkSheet(resp, n) : n === "Zdjęcia" && sheets.photos ? mkSheet(sheets.photos, n)
            : sheets.tabs[n] ? mkSheet(sheets.tabs[n], n) : null,
        insertSheet: (n: string) => {
          if (n !== "Zdjęcia") return mkSheet((sheets.tabs[n] = []), n);
          sheets.photos = [];
          return mkSheet(sheets.photos, n);
        },
      }),
      flush() {},
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => (alive(k) ? cache.get(k)! : null),
        getAll: (keys: string[]) => Object.fromEntries(keys.filter(alive).map((k) => [k, cache.get(k)!])),
        put: cachePut,
        putAll: (o: Record<string, string>, ttl?: number) => Object.entries(o).forEach(([k, v]) => cachePut(k, v, ttl)),
        remove: (k: string) => void (cache.delete(k), expiry.delete(k)),
        removeAll: (keys: string[]) => keys.forEach((k) => (cache.delete(k), expiry.delete(k))),
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: "SHA_256" }, Charset: { UTF_8: "UTF_8" },
      computeDigest: (_a: string, s: string) => Array.from(createHash("sha256").update(s, "utf8").digest()).map((x) => (x > 127 ? x - 256 : x)),
      computeHmacSha256Signature: (m: string, k: string) => Array.from(createHmac("sha256", k).update(m, "utf8").digest()).map((x) => (x > 127 ? x - 256 : x)),
      getUuid: () => randomUUID(),
      formatDate: () => dates.today, base64Decode: (b: string) => Array.from(Buffer.from(b, "base64")).map((x) => (x > 127 ? x - 256 : x)), newBlob: (bytes: number[], mime: string, name: string) => ({ bytes, mime, name }) },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "LINK" }, Permission: { VIEW: "VIEW" },
      getFileById: (id: string) => {
        const f = drive.find((x) => x.id === id);
        if (!f) throw new Error("Brak pliku " + id);
        return f;
      },
      getFolderById: (id: string) => {
        if (id !== "FOLDER") throw new Error("Brak folderu");
        return {
          getFiles: () => { driveListings.n++; let i = 0; return { hasNext: () => i < drive.length, next: () => drive[i++] }; },
          createFile: (blob: any) => {
            const f: any = { id: "f" + (drive.length + 1), blob, desc: "", sharing: null, created: new Date("2028-08-18T12:00:00Z"),
              getId() { return this.id; }, getDescription() { return this.desc; }, setDescription(d: string) { this.desc = d; },
              setSharing(a: string, p: string) { this.sharing = [a, p]; }, getDateCreated() { this.dateCalls = (this.dateCalls ?? 0) + 1; return this.created; },
              trashed: false, isTrashed() { return this.trashed; }, setTrashed(b: boolean) { this.trashed = b; } };
            drive.push(f); return f;
          },
          getFoldersByName: (n: string) => { const m = folders.filter((x) => x.name === n); let i = 0; return { hasNext: () => i < m.length, next: () => m[i++] }; },
          createFolder: (n: string) => {
            const sub: any = { name: n, files: [] as any[], createFile: (blob: any) => {
              const f: any = { id: "h" + (sub.files.length + 1), blob, sharing: null, getId() { return this.id; }, setSharing(a: string, p: string) { this.sharing = [a, p]; } };
              sub.files.push(f); return f;
            } };
            folders.push(sub); return sub;
          },
        };
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => void (props[k] = v), deleteProperty: (k: string) => void delete props[k] }) },
  };
  const src = ["Logic.js", "Code.js"].map((f) => readFileSync(resolve(process.cwd(), "apps-script", f), "utf8")).join("\n");
  runInNewContext(src, sandbox);
  sandbox.nowMs_ = () => clock.now;
  const get = (p: Record<string, string>) => JSON.parse(sandbox.doGet({ parameter: p }).s);
  const post = (b: unknown) => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(b) } }).s);
  return { get, post, resp, drive, inv, props, sandbox, cache, clock, driveListings, sheets, reads, formats, dates, folders };
}

const answer = (yes = true) => ({
  attendance: { p1: yes, p2: false },
  companion: null,
  bus: yes ? { wanted: true, seats: 1, stop: "Wrocław" } : null,
  lodging: null,
  notes: "",
});

describe("doGet / doPost", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => (t = setup()));

  it("zwraca zaproszenie bez Notatek", () => {
    const r = t.get({ action: "invitation", code: "abc2345" });
    expect(r.ok).toBe(true);
    expect(r.invitation.code).toBe("ABC2345");
    expect(r.invitation.response).toBeNull();
    expect(JSON.stringify(r)).not.toContain("sekret");
  });
  it("nieznany kod -> not_found", () => {
    expect(t.get({ action: "invitation", code: "ZZZZZZZ" })).toEqual({ ok: false, error: "not_found" });
  });
  it("rate limit po 20 żądaniach", () => {
    for (let i = 0; i < 20; i++) t.get({ action: "invitation", code: "ABC2345" });
    expect(t.get({ action: "invitation", code: "ABC2345" }).error).toBe("rate_limited");
  });
  it("rsvp zapisuje wiersz, a drugi oznacza poprzedni jako NIE", () => {
    expect(t.post({ action: "rsvp", code: "ABC2345", response: answer(true) }).ok).toBe(true);
    expect(t.post({ action: "rsvp", code: "ABC2345", response: answer(false) }).ok).toBe(true);
    expect(t.resp).toHaveLength(3);
    expect(t.resp[1][13]).toBe("NIE");
    expect(t.resp[2][13]).toBe("TAK");
    const r = t.get({ action: "invitation", code: "ABC2345" });
    expect(r.invitation.response.attendance.p1).toBe(false);
  });
  it("odrzuca niepoprawną odpowiedź", () => {
    const bad = { ...answer(), attendance: { p1: true, p9: true } };
    expect(t.post({ action: "rsvp", code: "ABC2345", response: bad }).ok).toBe(false);
    expect(t.resp).toHaveLength(1);
  });
  it("po terminie -> deadline", () => {
    const d = setup({ RSVP_DEADLINE: "2027-12-31" });
    expect(d.post({ action: "rsvp", code: "ABC2345", response: answer() })).toEqual({ ok: false, error: "deadline" });
  });
});

describe("zdjęcia", () => {
  const props = { PHOTOS_FOLDER_ID: "FOLDER", EVENT_CODE: "WESELE28" };
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
  const up = (code: string, extra: Record<string, unknown> = {}) =>
    ({ action: "photo", code, base64: jpeg, mime: "image/jpeg", author: "Anna", ...extra });

  it("kod wydarzenia dodaje zdjęcie: nazwa, opis, udostępnienie, odpowiedź (krótka, z tokenem usunięcia)", () => {
    const t = setup(props);
    const r = t.post(up("wesele28"));
    expect(r.ok).toBe(true);
    expect(Object.keys(r.photo).sort()).toEqual(["author", "createdAt", "deleteToken", "id"]);
    expect(r.photo).toMatchObject({ id: "f1", author: "Anna" });
    expect(new Date(r.photo.createdAt).toISOString()).toBe(r.photo.createdAt);
    expect(r.photo.deleteToken).toMatch(/^[0-9a-f]{64}$/);
    expect(t.drive[0].desc).toBe("Anna");
    expect(t.drive[0].sharing).toEqual(["LINK", "VIEW"]);
    expect(t.drive[0].blob.name).toMatch(/^\d{8}-\d{6}_Anna\.jpg$/);
    expect(t.drive[0].blob.mime).toBe("image/jpeg");
  });
  it("wysyłka dopisuje zdjęcie do zakładki „Zdjęcia” (tworzy ją z nagłówkiem)", () => {
    const t = setup(props);
    t.post(up("WESELE28"));
    t.post(up("ABC2345", { author: "" }));
    const rows = t.sheets.photos!;
    expect(rows[0]).toEqual(["Czas", "ID", "Autor", "Kod", "Usunięte"]);
    expect(rows.slice(1).map((r) => r.slice(1))).toEqual([
      ["f1", "Anna", "WESELE28", ""],
      ["f2", "Kowalscy", "ABC2345", ""],
    ]);
    expect(Object.prototype.toString.call(rows[1][0])).toBe("[object Date]"); // Date z kontekstu skryptu (inny realm)
  });
  it("ten sam uploadId (ponowienie po zerwanym połączeniu) nie tworzy duplikatu", () => {
    const t = setup(props);
    const a = t.post(up("WESELE28", { uploadId: "u-1234567890" }));
    const b = t.post(up("WESELE28", { uploadId: "u-1234567890" }));
    expect(b).toEqual(a);
    expect(t.drive).toHaveLength(1);
    expect(t.sheets.photos!).toHaveLength(2);
    // klucz należy do kodu — inny kod z tym samym uploadId dostaje własne zdjęcie
    expect(t.post(up("ABC2345", { uploadId: "u-1234567890" })).photo.id).toBe("f2");
  });
  it("zaproszenie bez podpisu -> autor to nazwa z koperty", () => {
    const t = setup(props);
    expect(t.post(up("ABC2345", { author: "" })).photo.author).toBe("Kowalscy");
  });
  it("obcy kod -> forbidden", () => {
    const t = setup(props);
    expect(t.post(up("ZZZZZZZ"))).toEqual({ ok: false, error: "forbidden" });
    expect(t.get({ action: "photos", code: "ZZZZZZZ" })).toEqual({ ok: false, error: "forbidden" });
    expect(t.drive).toHaveLength(0);
  });
  it("brak EVENT_CODE: zaproszenie działa, kod wydarzenia nie", () => {
    const t = setup({ PHOTOS_FOLDER_ID: "FOLDER" });
    expect(t.post(up("WESELE28")).error).toBe("forbidden");
    expect(t.post(up("ABC2345")).ok).toBe(true);
  });
  it("brak PHOTOS_FOLDER_ID lub zły folder -> server przy wysyłce; lista z arkusza działa bez Dysku", () => {
    expect(setup({ EVENT_CODE: "WESELE28" }).post(up("WESELE28"))).toMatchObject({ ok: false, error: "server" });
    expect(setup({ EVENT_CODE: "WESELE28", PHOTOS_FOLDER_ID: "ZLY" }).post(up("WESELE28")).error).toBe("server");
    expect(setup({ EVENT_CODE: "WESELE28", PHOTOS_FOLDER_ID: "ZLY" }).get({ action: "photos", code: "WESELE28" })).toEqual({ ok: true, photos: [] });
  });
  it("za duży base64 (>4 MB), zły mime i nie-JPEG -> server", () => {
    const t = setup(props);
    expect(t.post(up("WESELE28", { base64: "A".repeat(4 * 1024 * 1024 + 1) })).error).toBe("server");
    expect(t.post(up("WESELE28", { mime: "image/png" })).error).toBe("server");
    expect(t.post(up("WESELE28", { base64: Buffer.from("hello world").toString("base64") })).error).toBe("server");
    expect(t.post(up("WESELE28", { base64: "" })).error).toBe("server");
    expect(t.drive).toHaveLength(0);
  });
  it("lista: z zakładki „Zdjęcia”, od najnowszych, krótkie wpisy bez tokenów", () => {
    const t = setup(props);
    t.post(up("WESELE28", { author: "Pierwszy" }));
    t.post(up("WESELE28", { author: "Drugi" }));
    t.sheets.photos![1][0] = new Date("2028-08-18T12:00:00Z");
    t.sheets.photos![2][0] = new Date("2028-08-18T13:00:00Z");
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(r.ok).toBe(true);
    expect(r.photos).toEqual([
      { id: "f2", author: "Drugi", createdAt: "2028-08-18T13:00:00.000Z" },
      { id: "f1", author: "Pierwszy", createdAt: "2028-08-18T12:00:00.000Z" },
    ]);
  });
  it("lista: nie przegląda Dysku, a dla kodu wydarzenia nie czyta zaproszeń ani odpowiedzi", () => {
    const t = setup(props);
    t.post(up("WESELE28"));
    t.driveListings.n = 0;
    for (const k of Object.keys(t.reads)) delete t.reads[k];
    expect(t.get({ action: "photos", code: "WESELE28" }).photos).toHaveLength(1);
    expect(t.driveListings.n).toBe(0);
    expect(t.reads["Zaproszenia"] ?? 0).toBe(0);
    expect(t.reads["Odpowiedzi"] ?? 0).toBe(0);
  });
  it("lista: kod osobisty nie czyta odpowiedzi RSVP", () => {
    const t = setup(props);
    expect(t.get({ action: "photos", code: "ABC2345" }).ok).toBe(true);
    expect(t.reads["Odpowiedzi"] ?? 0).toBe(0);
  });
  it("limit wysyłek kodu osobistego: 60 na okno, następne okno znów pozwala", () => {
    const t = setup(props);
    for (let i = 0; i < 60; i++) expect(t.post(up("ABC2345")).ok).toBe(true);
    expect(t.post(up("ABC2345")).error).toBe("rate_limited");
    expect(t.get({ action: "invitation", code: "ABC2345" }).ok).toBe(true); // osobny licznik od RSVP
    t.clock.now += 600_000; // następne okno stałe
    expect(t.post(up("ABC2345")).ok).toBe(true);
  });
  it("okno jest stałe: ruch w trakcie nie przedłuża blokady", () => {
    const t = setup(props);
    for (let i = 0; i < 61; i++) t.post(up("ABC2345"));
    t.clock.now += 599_000;
    expect(t.post(up("ABC2345")).error).toBe("rate_limited");
    t.clock.now += 2_000; // nowe okno mimo ciągłego ruchu
    expect(t.post(up("ABC2345")).ok).toBe(true);
  });
  it("kod wydarzenia: 300 wysyłek na okno", () => {
    const t = setup(props);
    for (let i = 0; i < 300; i++) expect(t.post(up("WESELE28")).ok).toBe(true);
    expect(t.post(up("WESELE28")).error).toBe("rate_limited");
    t.clock.now += 600_000;
    expect(t.post(up("WESELE28")).ok).toBe(true);
  });
  it("kod wydarzenia: seria 70 odczytów listy nie jest blokowana", () => {
    const t = setup(props);
    for (let i = 0; i < 70; i++) expect(t.get({ action: "photos", code: "WESELE28" }).ok).toBe(true);
  });
  it("kod osobisty: lista ograniczona do 60 na okno", () => {
    const t = setup(props);
    for (let i = 0; i < 60; i++) expect(t.get({ action: "photos", code: "ABC2345" }).ok).toBe(true);
    expect(t.get({ action: "photos", code: "ABC2345" }).error).toBe("rate_limited");
  });
  it("lista: cache 30 s (trafienie, wygaśnięcie), unieważniany po wysyłce", () => {
    const t = setup(props);
    const sheetReads = () => t.reads["Zdjęcia"] ?? 0;
    t.post(up("WESELE28", { author: "Pierwszy" }));
    t.get({ action: "photos", code: "WESELE28" });
    const first = sheetReads();
    t.get({ action: "photos", code: "WESELE28" });
    expect(sheetReads()).toBe(first); // z cache
    t.clock.now += 31_000;
    t.get({ action: "photos", code: "WESELE28" });
    expect(sheetReads()).toBeGreaterThan(first); // wygasł
    const second = sheetReads();
    t.post(up("WESELE28", { author: "Drugi" }));
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(sheetReads()).toBeGreaterThan(second); // unieważniony po wysyłce
    expect(r.photos.map((p: any) => p.author)).toContain("Drugi");
  });
  it("lista: 1500 zdjęć mieści się w cache (w częściach po < 100 KB) i wraca w całości", () => {
    const t = setup(props);
    for (let i = 0; i < 1500; i++) {
      if (i % 250 === 0) t.clock.now += 600_000; // omiń limit wysyłek
      t.post(up("WESELE28", { author: "A".repeat(40) }));
    }
    expect(t.get({ action: "photos", code: "WESELE28" }).photos).toHaveLength(1500);
    const before = t.reads["Zdjęcia"];
    expect(before).toBeGreaterThan(0); // pierwsza lista z arkusza
    const listings = t.driveListings.n;
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(listings);
    expect(t.reads["Zdjęcia"]).toBe(before); // z cache, mimo > 100 KB łącznie
    expect(r.photos).toHaveLength(1500);
    expect(r.photos[0].author).toBe("A".repeat(40));
  });
  it("lista: brak jednej części w cache = odczyt z arkusza (bez pustej czy uciętej listy)", () => {
    const t = setup(props);
    for (let i = 0; i < 1000; i++) {
      if (i % 250 === 0) t.clock.now += 600_000;
      t.post(up("WESELE28", { author: "B".repeat(40) }));
    }
    t.get({ action: "photos", code: "WESELE28" });
    const part = [...t.cache.keys()].find((k) => /^pl2_.*_1$/.test(k))!;
    expect(part).toBeDefined();
    t.cache.delete(part);
    expect(t.get({ action: "photos", code: "WESELE28" }).photos).toHaveLength(1000);
  });
  it("lista: pomija wiersze z wpisem w kolumnie „Usunięte”", () => {
    const t = setup(props);
    t.post(up("WESELE28", { author: "Zostaje" }));
    t.post(up("WESELE28", { author: "Ukryte" }));
    t.sheets.photos![2][4] = "TAK";
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(r.photos.map((p: any) => p.author)).toEqual(["Zostaje"]);
  });
});

describe("usuwanie własnego zdjęcia", () => {
  const props = { PHOTOS_FOLDER_ID: "FOLDER", EVENT_CODE: "WESELE28" };
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
  const up = (code: string) => ({ action: "photo", code, base64: jpeg, mime: "image/jpeg", author: "Ola" });
  const del = (code: string, id: string, token: string) => ({ action: "photoDelete", code, id, token });

  it("ważny token: plik do kosza, wiersz oznaczony, znika z listy", () => {
    const t = setup(props);
    const { photo } = t.post(up("WESELE28"));
    t.post(up("WESELE28"));
    t.get({ action: "photos", code: "WESELE28" }); // lista trafia do cache
    expect(t.post(del("WESELE28", photo.id, photo.deleteToken))).toEqual({ ok: true });
    expect(t.drive[0].trashed).toBe(true);
    expect(t.sheets.photos![1][4]).not.toBe("");
    expect(t.get({ action: "photos", code: "WESELE28" }).photos.map((p: any) => p.id)).toEqual(["f2"]);
  });
  it("zły token albo token innego zdjęcia -> forbidden, nic się nie zmienia", () => {
    const t = setup(props);
    const a = t.post(up("WESELE28")).photo;
    const b = t.post(up("WESELE28")).photo;
    expect(t.post(del("WESELE28", a.id, "0".repeat(64)))).toEqual({ ok: false, error: "forbidden" });
    expect(t.post(del("WESELE28", a.id, b.deleteToken))).toEqual({ ok: false, error: "forbidden" });
    expect(t.post(del("WESELE28", a.id, ""))).toEqual({ ok: false, error: "forbidden" });
    expect(t.drive.every((f) => !f.trashed)).toBe(true);
    expect(t.sheets.photos!.slice(1).every((r) => r[4] === "")).toBe(true);
  });
  it("drugie usunięcie tego samego zdjęcia -> not_found", () => {
    const t = setup(props);
    const p = t.post(up("WESELE28")).photo;
    expect(t.post(del("WESELE28", p.id, p.deleteToken)).ok).toBe(true);
    expect(t.post(del("WESELE28", p.id, p.deleteToken))).toEqual({ ok: false, error: "not_found" });
  });
  it("obcy kod -> forbidden (bez sprawdzania tokenu)", () => {
    const t = setup(props);
    const p = t.post(up("WESELE28")).photo;
    expect(t.post(del("ZZZZZZZ", p.id, p.deleteToken))).toEqual({ ok: false, error: "forbidden" });
    expect(t.drive[0].trashed).toBe(false);
  });
  it("sekret tokenów powstaje raz i zostaje we właściwościach skryptu", () => {
    const t = setup({ PHOTOS_FOLDER_ID: "FOLDER", EVENT_CODE: "WESELE28" }); // świeży obiekt — setProperty pisze do przekazanego
    expect(t.props.PHOTO_TOKEN_SECRET).toBeUndefined();
    const a = t.post(up("WESELE28")).photo;
    const secret = t.props.PHOTO_TOKEN_SECRET;
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    t.post(up("WESELE28"));
    expect(t.props.PHOTO_TOKEN_SECRET).toBe(secret);
    expect(t.post(del("WESELE28", a.id, a.deleteToken)).ok).toBe(true);
  });
});

describe("uzgadnianie zakładki „Zdjęcia” z Dyskiem (menu)", () => {
  const props = { PHOTOS_FOLDER_ID: "FOLDER", EVENT_CODE: "WESELE28" };
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
  const up = (author: string) => ({ action: "photo", code: "WESELE28", base64: jpeg, mime: "image/jpeg", author });

  it("ukrywa zdjęcia z kosza, dopisuje pliki dodane ręcznie na Dysk, unieważnia cache", () => {
    const t = setup(props);
    t.post(up("Zostaje"));
    t.post(up("DoKosza"));
    t.get({ action: "photos", code: "WESELE28" });
    t.drive[1].trashed = true;
    // plik wrzucony ręcznie do folderu (poza stroną)
    t.drive.push({ id: "reczny", desc: "Fotograf", trashed: false, created: new Date("2028-08-19T10:00:00Z"),
      getId() { return this.id; }, getDescription() { return this.desc; }, isTrashed() { return this.trashed; },
      getDateCreated() { return this.created; } });
    expect(t.sandbox.syncPhotoIndex_()).toEqual({ added: 1, hidden: 1 });
    expect(t.get({ action: "photos", code: "WESELE28" }).photos.map((p: any) => p.author)).toEqual(["Fotograf", "Zostaje"]);
    expect(t.sandbox.syncPhotoIndex_()).toEqual({ added: 0, hidden: 0 }); // drugi raz nic do zrobienia
  });
});

describe("panel administratora", () => {
  const PASSWORD = "HasloTestowe123";
  const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
  const mk = (extra: Record<string, string> = {}) => {
    const salt = "sol-testowa";
    const L: any = { module: { exports: {} } };
    runInNewContext(readFileSync(resolve(process.cwd(), "apps-script", "Logic.js"), "utf8"), L);
    const props = {
      ADMIN_PASSWORD_SALT: salt,
      ADMIN_PASSWORD_HASH: L.module.exports.hashPassword(PASSWORD, salt, sha),
      ADMIN_TOKEN_SECRET: "sekret-tokenow",
      EVENT_CODE: "WESELE28",
      SITE_URL: "https://wesele.example",
      ...extra,
    };
    const t = setup(props);
    const adm = (op: string, rest: Record<string, unknown> = {}) => t.post({ action: "admin", op, ...rest });
    const login = () => adm("login", { password: PASSWORD }).token as string;
    return { ...t, adm, login };
  };
  const input = (o: Record<string, unknown> = {}) => ({
    envelopeName: "Nowak", slots: ["Jan", "", "Ola", "", "", "", "", ""], plusOne: true, bus: false, lodging: true, notes: "n", ...o,
  });

  it("list bez tokenu i z podrobionym tokenem -> unauthorized, bez danych", () => {
    const t = mk();
    for (const token of [undefined, "", "abc", "9999999999999." + "0".repeat(64)]) {
      const r = t.adm("list", { token });
      expect(r).toEqual({ ok: false, error: "unauthorized" });
    }
    expect(JSON.stringify(t.adm("list"))).not.toContain("Kowalscy");
  });
  it("token po zmianie ADMIN_TOKEN_SECRET -> unauthorized", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("list", { token }).ok).toBe(true);
    t.props.ADMIN_TOKEN_SECRET = "nowy-sekret";
    expect(t.adm("list", { token })).toEqual({ ok: false, error: "unauthorized" });
  });
  it("zły login -> unauthorized; 5 złych, potem dobre hasło -> rate_limited", () => {
    const t = mk();
    for (let i = 0; i < 5; i++) expect(t.adm("login", { password: "zle" + i })).toEqual({ ok: false, error: "unauthorized" });
    expect(t.adm("login", { password: PASSWORD })).toEqual({ ok: false, error: "rate_limited" });
  });
  it("4 złe próby nie blokują poprawnego hasła; brak skonfigurowanego hasła -> unauthorized", () => {
    const t = mk();
    for (let i = 0; i < 4; i++) t.adm("login", { password: "zle" });
    const r = t.adm("login", { password: PASSWORD });
    expect(r.ok).toBe(true);
    expect(r.token).toMatch(/^\d+\.[0-9a-f]{64}$/);
    expect(r.expiresAt).toBeGreaterThan(Date.now() + 13 * 24 * 3600 * 1000);
    const e = setup({});
    expect(JSON.parse(e.sandbox.doPost({ postData: { contents: JSON.stringify({ action: "admin", op: "login", password: "" }) } }).s).error).toBe("unauthorized");
  });
  it("świeża instalacja (brak soli/skrótu/sekretu) + poprawne hasło -> unauthorized, bez tokenu", () => {
    const e = setup({});
    const r = JSON.parse(e.sandbox.doPost({ postData: { contents: JSON.stringify({ action: "admin", op: "login", password: "HasloTestowe123" }) } }).s);
    expect(r).toEqual({ ok: false, error: "unauthorized" });
  });
  it("licznik prób rośnie PRZED haszowaniem (równoległe zgadywanie nie obejdzie limitu)", () => {
    const t = mk();
    let seen = -1;
    const orig = t.sandbox.hashPassword;
    t.sandbox.hashPassword = (...a: unknown[]) => {
      seen = Number(t.cache.get("adm_fail") ?? 0);
      return orig(...a);
    };
    t.adm("login", { password: "zleHaslo12345" });
    expect(seen).toBe(1);
    // symulacja: 5 prób "w locie" — każda rezerwuje slot zanim którakolwiek skończy haszować
    const t2 = mk();
    const results: string[] = [];
    const o2 = t2.sandbox.hashPassword;
    let depth = 0;
    t2.sandbox.hashPassword = (...a: unknown[]) => {
      if (depth === 0) {
        depth++;
        for (let i = 0; i < 9; i++) results.push(t2.adm("login", { password: "x".repeat(12) + i }).error);
        depth--;
      }
      return o2(...a);
    };
    t2.adm("login", { password: "zleHaslo12345" });
    expect(results.filter((e) => e === "rate_limited")).toHaveLength(5);
  });
  it("udane logowanie zwraca zarezerwowany slot", () => {
    const t = mk();
    for (let i = 0; i < 10; i++) expect(t.adm("login", { password: PASSWORD }).ok).toBe(true);
  });
  it("save nowego wiersza dopisuje brakujące nagłówki kolumn panelu", () => {
    const t = mk();
    const col = t.inv[0].indexOf("Nocleg");
    t.inv[0][col] = "Zmieniony";
    const r = t.adm("save", { token: t.login(), invitation: input() });
    expect(r.ok).toBe(true);
    expect(t.inv[0]).toContain("Nocleg");
    expect(t.inv[t.inv.length - 1][t.inv[0].indexOf("Nocleg")]).toBe("TAK");
  });
  it("hasło nie trafia do właściwości ani do pamięci podręcznej w jawnej postaci", () => {
    const t = mk();
    t.adm("login", { password: "zleHaslo12345" });
    t.login();
    expect(JSON.stringify(t.props)).not.toContain(PASSWORD);
    expect(JSON.stringify([...t.cache])).not.toContain(PASSWORD);
    expect(JSON.stringify([...t.cache])).not.toContain("zleHaslo12345");
  });
  it("list: tylko nieusunięte, z response/respondedAt i eventCode", () => {
    const t = mk();
    t.post({ action: "rsvp", code: "ABC2345", response: answer(true) });
    const r = t.adm("list", { token: t.login() });
    expect(r.ok).toBe(true);
    expect(r.eventCode).toBe("WESELE28");
    expect(typeof r.generatedAt).toBe("string");
    expect(r.invitations.map((i: any) => i.code)).toEqual(["ABC2345"]);
    const i = r.invitations[0];
    expect(i.slots).toEqual(["Anna", "Tomek", "", "", "", "", "", ""]);
    expect(i.response.attendance.p1).toBe(true);
    expect(typeof i.respondedAt).toBe("string");
    expect(i.notes).toBe("sekret");
  });
  it("save bez kodu: nowy unikalny kod (nie kod usuniętego), wiersz i link", () => {
    const t = mk();
    const r = t.adm("save", { token: t.login(), invitation: input() });
    expect(r.ok).toBe(true);
    expect(r.invitation.code).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
    expect(["ABC2345", "DEL9999"]).not.toContain(r.invitation.code);
    expect(r.invitation.slots).toEqual(["Jan", "", "Ola", "", "", "", "", ""]);
    const row = t.inv[t.inv.length - 1];
    expect(row[0]).toBe(r.invitation.code);
    expect(row[1]).toBe("Nowak");
    expect(row[3]).toBe("");
    expect(row[4]).toBe("Ola");
    expect(row[13]).toBe(`="https://wesele.example/?z="&A${t.inv.length}`);
    expect(row[15]).toBe("");
  });
  it("kody nigdy nie kolidują z usuniętymi (generator zmuszony do kolizji)", () => {
    const t = mk();
    const seq = ["DEL9999", "ABC2345"];
    // rnd zwraca indeksy alfabetu odtwarzające kolejno kody z arkusza, potem losowe
    t.sandbox.generateCode = (existing: Set<string>) => {
      for (const c of seq) expect(existing.has(c)).toBe(true);
      return "NOWY234";
    };
    expect(t.adm("save", { token: t.login(), invitation: input() }).invitation.code).toBe("NOWY234");
  });
  it("save z kodem: nadpisuje tylko kolumny panelu, sloty bez przesuwania", () => {
    const t = mk();
    t.inv[1][5] = "Zosia"; // Osoba 4 (zajęty slot)
    t.inv[1][14] = "prywatna notatka";

    const token = t.login();
    const before = [...t.inv[1]];
    const r = t.adm("save", { token, invitation: input({ code: "abc2345", envelopeName: "Kowalscy 2", slots: ["Anna", "", "", "Zosia", "", "", "", ""], notes: "=HACK()" }) });
    expect(r.ok).toBe(true);
    const row = t.inv[1];
    expect(row[0]).toBe("ABC2345");
    expect(row[1]).toBe("Kowalscy 2");
    expect(row.slice(2, 10)).toEqual(["Anna", "", "", "Zosia", "", "", "", ""]);
    expect(row[14]).toBe("'=HACK()");
    expect(row[13]).toBe(`="https://wesele.example/?z="&A2`);
    expect(row[15]).toBe(before[15]);
    expect(t.inv).toHaveLength(3);
    expect(r.invitation.slots[3]).toBe("Zosia");
  });
  it("save: kod usuniętego lub nieznany -> not_found; zła walidacja -> invalid + message", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("save", { token, invitation: input({ code: "DEL9999" }) }).error).toBe("not_found");
    expect(t.adm("save", { token, invitation: input({ code: "ZZZZZZZ" }) }).error).toBe("not_found");
    const bad = t.adm("save", { token, invitation: input({ envelopeName: "" }) });
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe("invalid");
    expect(typeof bad.message).toBe("string");
    expect(t.inv).toHaveLength(3);
  });
  it("save bez SITE_URL: link pusty, nic nie pęka", () => {
    const t = mk({ SITE_URL: "" });
    const r = t.adm("save", { token: t.login(), invitation: input() });
    expect(r.ok).toBe(true);
    expect(t.inv[t.inv.length - 1][13]).toBe("");
  });
  it("delete: ustawia Usunięte; gość dostaje not_found (strona i RSVP), lista bez niego", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("delete", { token, code: "abc2345" })).toEqual({ ok: true });
    expect(String(t.inv[1][15])).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(t.get({ action: "invitation", code: "ABC2345" })).toEqual({ ok: false, error: "not_found" });
    expect(t.post({ action: "rsvp", code: "ABC2345", response: answer(true) })).toEqual({ ok: false, error: "not_found" });
    expect(t.resp).toHaveLength(1);
    expect(t.adm("list", { token }).invitations).toEqual([]);
    expect(t.adm("delete", { token, code: "ABC2345" }).error).toBe("not_found");
  });
  it("galeria: usunięte zaproszenie nie daje dostępu do zdjęć", () => {
    const t = mk({ PHOTOS_FOLDER_ID: "FOLDER" });
    expect(t.get({ action: "photos", code: "DEL9999" })).toEqual({ ok: false, error: "forbidden" });
  });
  it("history: odpowiedzi kodu, najnowsze pierwsze", () => {
    const t = mk();
    t.post({ action: "rsvp", code: "ABC2345", response: answer(true) });
    t.post({ action: "rsvp", code: "ABC2345", response: answer(false) });
    const r = t.adm("history", { token: t.login(), code: "abc2345" });
    expect(r.ok).toBe(true);
    expect(r.responses).toHaveLength(2);
    expect(r.responses[0].response.attendance.p1).toBe(false);
    expect(r.responses[1].response.attendance.p1).toBe(true);
    expect(typeof r.responses[0].submittedAt).toBe("string");
    expect(t.adm("history", { token: t.login(), code: "ZZZZZZZ" }).responses).toEqual([]);
  });
  it("nieznany op -> invalid; operacje bez tokenu nie ujawniają nic", () => {
    const t = mk();
    expect(t.adm("nieznany", { token: t.login() }).error).toBe("invalid");
    expect(t.adm("delete", { code: "ABC2345" }).error).toBe("unauthorized");
    expect(t.adm("save", { invitation: input() }).error).toBe("unauthorized");
    expect(t.adm("history", { code: "ABC2345" }).error).toBe("unauthorized");
  });

  const hallDoc = (version: number, assignments: Record<string, unknown> = {}) => ({
    hall: { imageId: null, aspect: 1.5, tables: [{ id: "t1", label: "1", shape: "round", x: 0.5, y: 0.5, size: 0.1, rotated: false, seats: 8 }] },
    assignments,
    version,
  });
  it("nowe operacje bez tokenu -> unauthorized", () => {
    const t = mk();
    for (const op of ["hallGet", "hallSave", "hallImage", "settingsGet", "settingsSave", "plannerGet", "plannerSave"]) expect(t.adm(op).error).toBe("unauthorized");
    expect(t.props.DJ_KEY).toBeUndefined();
  });
  it("plan sali: pusty = wersja 0; zapis podbija wersję; stara wersja -> conflict, nic nie ginie", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("hallGet", { token }).doc).toEqual({ hall: { imageId: null, aspect: 1.5, tables: [] }, assignments: {}, version: 0 });
    const a = t.adm("hallSave", { token, doc: hallDoc(0, { "ABC2345:p1": { table: "t1", seat: 0 } }) });
    expect(a.ok).toBe(true);
    expect(a.doc.version).toBe(1);
    expect(JSON.parse(t.sheets.tabs["Plan sali"][0][0] as string).version).toBe(1);
    // drugi telefon zapisuje na starej wersji
    expect(t.adm("hallSave", { token, doc: hallDoc(0) })).toEqual({ ok: false, error: "conflict" });
    const now = t.adm("hallGet", { token }).doc;
    expect(now.version).toBe(1);
    expect(now.assignments).toEqual({ "ABC2345:p1": { table: "t1", seat: 0 } });
    expect(t.adm("hallSave", { token, doc: hallDoc(1) }).doc.version).toBe(2);
  });
  const plannerDoc = (version: number, note = "", count = 1) => ({
    version, budget: 9200000, tasks: [],
    items: Array.from({ length: count }, (_, i) => ({ id: "i" + i, category: "Sala", name: "Sala Sarah", vendor: "", note,
      pricing: "perGuest", amount: 38000, payments: [] })),
  });
  it("planer: pusty = wersja 0; zapis podbija wersję; stara wersja -> conflict", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("plannerGet", { token }).doc).toEqual({ budget: null, items: [], tasks: [], version: 0 });
    const a = t.adm("plannerSave", { token, doc: plannerDoc(0) });
    expect(a.ok).toBe(true);
    expect(a.doc.version).toBe(1);
    expect(JSON.parse(t.sheets.tabs["Planer"][0][0] as string).version).toBe(1);
    expect(t.adm("plannerGet", { token }).doc.items[0].name).toBe("Sala Sarah");
    expect(t.adm("plannerSave", { token, doc: plannerDoc(0) })).toEqual({ ok: false, error: "conflict" });
    expect(t.adm("plannerSave", { token, doc: plannerDoc(1) }).doc.version).toBe(2);
  });
  it("planer: zły dokument -> invalid z komunikatem; za duży -> „Planer jest za duży”", () => {
    const t = mk();
    const token = t.login();
    const bad = plannerDoc(0);
    bad.items[0].name = "";
    const r = t.adm("plannerSave", { token, doc: bad });
    expect(r.error).toBe("invalid");
    expect(r.message).toBeTruthy();
    expect(t.adm("plannerSave", { token, doc: plannerDoc(0, "x".repeat(300), 150) })).toEqual({ ok: false, error: "invalid", message: "Planer jest za duży" });
    expect(t.sheets.tabs["Planer"]).toBeUndefined();
  });
  it("plan sali: zły dokument -> invalid z komunikatem", () => {
    const t = mk();
    const r = t.adm("hallSave", { token: t.login(), doc: hallDoc(0, { "A:p1": { table: "t1", seat: 8 } }) });
    expect(r.error).toBe("invalid");
    expect(typeof r.message).toBe("string");
    expect(t.sheets.tabs["Plan sali"]).toBeUndefined();
  });
  it("zapis planu unieważnia odpowiedź dnia w cache (kod wydarzenia)", () => {
    const t = mk({ WEDDING_DATE: "2028-08-18" });
    t.dates.today = "2028-08-18";
    const token = t.login();
    t.adm("hallSave", { token, doc: hallDoc(0) });
    expect(t.get({ action: "day", code: "WESELE28" }).day.directory).toEqual([]);
    t.adm("hallSave", { token, doc: hallDoc(1, { "ABC2345:p1": { table: "t1", seat: 4 } }) });
    expect(t.get({ action: "day", code: "WESELE28" }).day.directory).toEqual([{ name: "Anna", table: "t1", tableLabel: "1", seat: 4 }]);
  });
  it("rzut sali: JPEG w podfolderze „Plan sali” folderu zdjęć, udostępniony; zły plik -> server", () => {
    const t = mk({ PHOTOS_FOLDER_ID: "FOLDER" });
    const token = t.login();
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
    const r = t.adm("hallImage", { token, base64: jpeg, mime: "image/jpeg" });
    expect(r).toEqual({ ok: true, imageId: "h1" });
    expect(t.adm("hallImage", { token, base64: jpeg, mime: "image/jpeg" }).imageId).toBe("h2");
    expect(t.folders.map((f: any) => f.name)).toEqual(["Plan sali"]); // podfolder raz, nie w galerii
    expect(t.folders[0].files[0].sharing).toEqual(["LINK", "VIEW"]);
    expect(t.drive).toHaveLength(0);
    expect(t.adm("hallImage", { token, base64: Buffer.from("nie jpeg").toString("base64") }).error).toBe("server");
    expect(mk().adm("hallImage", { token: t.login(), base64: jpeg }).error).toBe("server"); // brak PHOTOS_FOLDER_ID
  });
  it("ustawienia: DJ_KEY tworzony raz (12 znaków z alfabetu kodów), weddingDateSet, Jam z walidacją", () => {
    const t = mk();
    const token = t.login();
    const a = t.adm("settingsGet", { token }).settings;
    expect(a.djKey).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
    expect(a).toEqual({ jamUrl: null, djKey: a.djKey, weddingDateSet: false });
    expect(t.adm("settingsGet", { token }).settings.djKey).toBe(a.djKey);
    expect(t.props.DJ_KEY).toBe(a.djKey);
    t.props.WEDDING_DATE = "2028-08-18";
    expect(t.adm("settingsGet", { token }).settings.weddingDateSet).toBe(true);
    const s = t.adm("settingsSave", { token, jamUrl: " https://open.spotify.com/socialsession/abc " });
    expect(s.settings.jamUrl).toBe("https://open.spotify.com/socialsession/abc");
    expect(t.props.JAM_URL).toBe("https://open.spotify.com/socialsession/abc");
    const bad = t.adm("settingsSave", { token, jamUrl: "https://evil.com/x" });
    expect(bad.error).toBe("invalid");
    expect(t.props.JAM_URL).toBe("https://open.spotify.com/socialsession/abc");
    expect(t.adm("settingsSave", { token, jamUrl: null }).settings.jamUrl).toBeNull();
    expect(t.props.JAM_URL).toBeUndefined();
  });
  it("flaga Poprawiny: zapis w kolumnie dopisanej na końcu, odczyt w list", () => {
    const t = mk();
    const token = t.login();
    const r = t.adm("save", { token, invitation: input({ code: "ABC2345", slots: ["Anna", "Tomek", "", "", "", "", "", ""], afterParty: true }) });
    expect(r.invitation.afterParty).toBe(true);
    expect(t.inv[0].slice(0, 16)).toEqual(["Kod", "Na kopercie", "Osoba 1", "Osoba 2", "Osoba 3", "Osoba 4", "Osoba 5", "Osoba 6", "Osoba 7", "Osoba 8", "+1", "Autobus", "Nocleg", "Link", "Notatki", "Usunięte"]);
    expect(t.inv[0][16]).toBe("Poprawiny");
    expect(t.inv[1][16]).toBe("TAK");
    expect(t.adm("list", { token }).invitations[0].afterParty).toBe(true);
    expect(t.get({ action: "invitation", code: "ABC2345" }).invitation.afterParty).toBe(true);
  });
  const tStop = (id: string, name: string, o: Record<string, unknown> = {}) => ({ id, name, time: "14:00", lat: 51.1, lng: 17.03, ...o });
  const tCourse = (id: string, dir: string, stops: unknown[], o: Record<string, unknown> = {}) =>
    ({ id, dir, time: null, seats: null, place: null, stops, ...o });
  const tDoc = (version: number, stops: unknown[] = [tStop("a", "Wrocław")], more: unknown[] = []) =>
    ({ version, courses: [tCourse("d1", "there", stops), ...more] });
  const back = (o: Record<string, unknown> = {}) => tCourse("r1", "back", [tStop("rk", "Kąty", { time: null })], { time: "01:00", ...o });
  const bus = (o: Record<string, unknown> = {}) => ({ wanted: true, seats: 1, course: "d1", stop: "a", ...o });
  const lastRow = (t: { resp: unknown[][] }) => t.resp[t.resp.length - 1];
  it("transport: bez tokena unauthorized; pusty = wersja 0 i courses null; zapis podbija wersję; stara -> conflict", () => {
    const t = mk();
    for (const op of ["transportGet", "transportSave", "driverKeyNew", "busMove"]) expect(t.adm(op).error).toBe("unauthorized");
    const token = t.login();
    expect(t.adm("transportGet", { token })).toEqual({ ok: true, doc: { version: 0, courses: null }, driverKey: null });
    expect(t.sheets.tabs["Transport"]).toBeUndefined();
    expect(t.adm("transportSave", { token, doc: tDoc(0) }).doc.version).toBe(1);
    expect(t.adm("transportGet", { token }).doc.courses[0].stops[0].name).toBe("Wrocław");
    expect(t.adm("transportSave", { token, doc: tDoc(0) })).toEqual({ ok: false, error: "conflict" });
    expect(t.adm("transportSave", { token, doc: tDoc(1) }).doc.version).toBe(2);
  });
  it("transport: stary zapis (same przystanki) czytany jako kurs dojazdu", () => {
    const t = mk();
    const token = t.login();
    t.sheets.tabs["Transport"] = [[JSON.stringify({ version: 4, stops: [tStop("a", "Wrocław")] })]];
    const doc = t.adm("transportGet", { token }).doc;
    expect(doc.version).toBe(4);
    expect(doc.courses[0]).toMatchObject({ id: "dojazd", dir: "there", stops: [{ id: "a", name: "Wrocław" }] });
    expect(t.get({ action: "invitation", code: "ABC2345" }).invitation.transport.courses[0].stops).toEqual([{ id: "a", name: "Wrocław", time: "14:00" }]);
  });
  it("transport: zły dokument -> invalid; za duży -> komunikat", () => {
    const t = mk();
    const token = t.login();
    expect(t.adm("transportSave", { token, doc: tDoc(0, [tStop("a", "")]) }).error).toBe("invalid");
    expect(t.adm("transportSave", { token, doc: { version: 0, stops: [] } }).error).toBe("invalid");
    const big = Array.from({ length: 20 }, (_, i) => tStop("s" + i, "P" + i + "x".repeat(97)));
    const orig = t.sandbox.MAX_CELL_CHARS;
    t.sandbox.MAX_CELL_CHARS = 1000;
    expect(t.adm("transportSave", { token, doc: tDoc(0, big) })).toEqual({ ok: false, error: "invalid", message: "Transport jest za duży" });
    t.sandbox.MAX_CELL_CHARS = orig;
  });
  it("kierowca: klucz z panelu, stary klucz przestaje działać, kursy z nazwiskami", () => {
    const t = mk();
    const token = t.login();
    expect(t.post({ action: "driver", key: "" })).toEqual({ ok: false, error: "forbidden" });
    const k1 = t.adm("driverKeyNew", { token }).driverKey as string;
    expect(k1).toMatch(/^[A-Z0-9]{12}$/);
    expect(t.adm("transportGet", { token }).driverKey).toBe(k1);
    expect(t.post({ action: "driver", key: "ZLYKLUCZ1234" })).toEqual({ ok: false, error: "forbidden" });
    t.adm("transportSave", { token, doc: tDoc(0, undefined, [back()]) });
    t.post({ action: "rsvp", code: "ABC2345", response: { ...answer(true), bus: bus(), busBack: bus({ course: "r1", stop: "rk" }) } });
    const r = t.post({ action: "driver", key: k1.toLowerCase() });
    expect(r.ok).toBe(true);
    expect(r.courses.map((c: any) => c.course.id)).toEqual(["d1", "r1"]);
    expect(r.courses[0].entries[0]).toMatchObject({ kind: "stop", name: "Wrocław", seats: 1, who: [{ name: "Kowalscy", seats: 1 }] });
    expect(r.courses[1].entries[0]).toMatchObject({ kind: "stop", name: "Kąty", seats: 1 });
    const k2 = t.adm("driverKeyNew", { token }).driverKey;
    expect(k2).not.toBe(k1);
    expect(t.post({ action: "driver", key: k1 })).toEqual({ ok: false, error: "forbidden" });
    expect(t.post({ action: "driver", key: k2 }).ok).toBe(true);
  });
  it("zaproszenie: transport null bez zapisu, potem kursy bez współrzędnych; RSVP spoza kursu odrzucone", () => {
    const t = mk();
    const token = t.login();
    expect(t.get({ action: "invitation", code: "ABC2345" }).invitation.transport).toBeNull();
    t.adm("transportSave", { token, doc: tDoc(0, [tStop("a", "Kąty", { time: null })], [back({ place: { name: "Sala", lat: null, lng: null } })]) });
    expect(t.get({ action: "invitation", code: "ABC2345" }).invitation.transport).toEqual({
      courses: [
        { id: "d1", dir: "there", time: null, seats: null, free: null, placeName: null, stops: [{ id: "a", name: "Kąty", time: null }] },
        { id: "r1", dir: "back", time: "01:00", seats: null, free: null, placeName: "Sala", stops: [{ id: "rk", name: "Kąty", time: null }] },
      ],
    });
    expect(t.post({ action: "rsvp", code: "ABC2345", response: answer(true) })).toEqual({ ok: false, error: "server", message: "Wybierz przystanek z listy" });
    expect(t.post({ action: "rsvp", code: "ABC2345", response: { ...answer(true), bus: bus({ stop: "rk" }) } }).ok).toBe(false);
    expect(t.post({ action: "rsvp", code: "ABC2345", response: { ...answer(true), bus: bus() } }).ok).toBe(true);
  });
  it("RSVP z powrotem: etykiety w arkuszu i 3 kolumny powrotu", () => {
    const t = mk();
    const token = t.login();
    t.adm("transportSave", { token, doc: tDoc(0, undefined, [back()]) });
    expect(t.post({ action: "rsvp", code: "ABC2345", response: { ...answer(true), bus: bus(), busBack: bus({ course: "r1", stop: "rk" }) } }).ok).toBe(true);
    const row = lastRow(t);
    expect(row[8]).toBe("14:00 · Wrocław");
    expect(row.slice(17)).toEqual(["TAK", 1, "Kurs 01:00 · Kąty"]);
    expect(JSON.parse(row[14] as string).busBack.label).toBe("Kurs 01:00 · Kąty");
  });
  it("limit miejsc: wolne w zaproszeniu, pełny kurs odrzuca, ta sama odpowiedź na przepełnionym przechodzi", () => {
    const t = mk();
    const token = t.login();
    t.inv.push(["NOW2345", "Nowakowie", "Jan", "Ola", "", "", "", "", "", "", "", "TAK", "", "", "", ""]);
    t.adm("transportSave", { token, doc: tDoc(0, undefined, [back({ seats: 2 })]) });
    t.post({ action: "rsvp", code: "NOW2345", response: { attendance: { p1: true, p2: true }, companion: null, bus: bus({ seats: 2 }),
      busBack: bus({ course: "r1", stop: "rk", seats: 2 }), lodging: null, notes: "" } });
    const tr = t.get({ action: "invitation", code: "ABC2345" }).invitation.transport;
    expect(tr.courses[1].free).toBe(0);
    const n = t.resp.length;
    const full = { ...answer(true), bus: bus(), busBack: bus({ course: "r1", stop: "rk" }) };
    expect(t.post({ action: "rsvp", code: "ABC2345", response: full })).toEqual({ ok: false, error: "server", message: "Brak wolnych miejsc w tym kursie — wybierz inny" });
    expect(t.resp.length).toBe(n);
    // Nowakowie poprawiają tylko uwagi — kurs pełny przez nich samych, ale bez przyrostu miejsc
    expect(t.post({ action: "rsvp", code: "NOW2345", response: { attendance: { p1: true, p2: true }, companion: null, bus: bus({ seats: 2 }),
      busBack: bus({ course: "r1", stop: "rk", seats: 2 }), lodging: null, notes: "zmiana" } }).ok).toBe(true);
    expect(t.get({ action: "invitation", code: "NOW2345" }).invitation.transport.courses[1].free).toBe(2);
  });
  it("busMove: nowy wiersz z etykietą i movedBy, stary nieaktualny; błędy bez zapisu", () => {
    const t = mk();
    const token = t.login();
    t.adm("transportSave", { token, doc: tDoc(0, [tStop("a", "Wrocław"), tStop("b", "Kąty", { time: "14:40" })], [back()]) });
    expect(t.adm("busMove", { token, code: "ABC2345", dir: "there", course: "d1", stop: "b" })).toEqual({ ok: false, error: "invalid", message: "Ten gość nie ma odpowiedzi" });
    t.post({ action: "rsvp", code: "ABC2345", response: { ...answer(true), bus: bus() } });
    const n = t.resp.length;
    expect(t.adm("busMove", { token, code: "abc2345", dir: "there", course: "d1", stop: "b" })).toEqual({ ok: true });
    expect(t.resp.length).toBe(n + 1);
    expect(t.resp[n - 1][13]).toBe("NIE");
    const row = lastRow(t);
    expect(row[13]).toBe("TAK");
    expect(row[8]).toBe("14:40 · Kąty");
    expect(JSON.parse(row[14] as string)).toMatchObject({ movedBy: "panel", bus: { course: "d1", stop: "b", seats: 1 } });
    expect(t.adm("busMove", { token, code: "ABC2345", dir: "back", course: "r1", stop: "rk" }).ok).toBe(true);
    expect(lastRow(t).slice(17)).toEqual(["TAK", 1, "Kurs 01:00 · Kąty"]);
    const m = t.resp.length;
    expect(t.adm("busMove", { token, code: "ABC2345", dir: "back", course: "d1", stop: "a" }).error).toBe("invalid");
    expect(t.adm("busMove", { token, code: "NIEMA22", dir: "there", course: "d1", stop: "a" }).error).toBe("invalid");
    expect(t.resp.length).toBe(m);
  });
});

describe("etapy: dzień wesela, piosenki, DJ", () => {
  const props = { EVENT_CODE: "WESELE28", WEDDING_DATE: "2028-08-18", JAM_URL: "https://spotify.link/jam", DJ_KEY: "DJKEY2345678" };
  const hall = { imageId: null, aspect: 1, tables: [{ id: "t1", label: "Stół 5", shape: "round", x: 0.5, y: 0.5, size: 0.1, rotated: false, seats: 8 }] };
  const plan = (t: ReturnType<typeof setup>, assignments: Record<string, unknown>) =>
    (t.sheets.tabs["Plan sali"] = [[JSON.stringify({ hall, assignments, version: 1 })]]);
  const seats = { "ABC2345:p1": { table: "t1", seat: 2 }, "ABC2345:p2": { table: "t1", seat: 3 } };
  const song = (code: string, s = "Dancing Queen — ABBA", from = "Anna") => ({ action: "song", code, song: s, from });

  it("day: kod osobisty -> własne miejsca bez odmów, bez directory, z Jamem — także przed dniem wesela", () => {
    const t = setup(props);
    plan(t, seats);
    t.post({ action: "rsvp", code: "ABC2345", response: answer(true) }); // Tomek odmówił
    expect(t.get({ action: "day", code: "abc2345" })).toEqual({
      ok: true,
      day: { hall, mine: [{ name: "Anna", table: "t1", tableLabel: "Stół 5", seat: 2 }], directory: null, jamUrl: "https://spotify.link/jam" },
    });
  });
  it("day: obcy i usunięty kod -> forbidden; brak planu -> hall null", () => {
    const t = setup(props);
    expect(t.get({ action: "day", code: "ZZZZZZZ" })).toEqual({ ok: false, error: "forbidden" });
    expect(t.get({ action: "day", code: "DEL9999" })).toEqual({ ok: false, error: "forbidden" });
    expect(t.get({ action: "day", code: "ABC2345" }).day).toEqual({ hall: null, mine: [], directory: null, jamUrl: "https://spotify.link/jam" });
  });
  it("day: kod wydarzenia -> directory tylko w dniu wesela (dzień w Warszawie), bez WEDDING_DATE nigdy", () => {
    const t = setup(props);
    plan(t, seats);
    t.dates.today = "2028-08-17";
    expect(t.get({ action: "day", code: "wesele28" }).day).toEqual({ hall, mine: [], directory: null, jamUrl: "https://spotify.link/jam" });
    t.dates.today = "2028-08-18";
    expect(t.get({ action: "day", code: "WESELE28" }).day.directory.map((s: any) => s.name)).toEqual(["Anna", "Tomek"]);
    const n = setup({ EVENT_CODE: "WESELE28" });
    plan(n, seats);
    n.dates.today = "2028-08-18";
    expect(n.get({ action: "day", code: "WESELE28" }).day.directory).toBeNull();
  });
  it("day: odpowiedź kodu wydarzenia z cache 60 s (bez czytania arkusza)", () => {
    const t = setup(props);
    plan(t, seats);
    t.dates.today = "2028-08-18";
    t.get({ action: "day", code: "WESELE28" });
    for (const k of Object.keys(t.reads)) delete t.reads[k];
    for (let i = 0; i < 50; i++) expect(t.get({ action: "day", code: "WESELE28" }).ok).toBe(true);
    expect(Object.values(t.reads).reduce((a, b) => a + b, 0)).toBe(0);
    t.clock.now += 61_000;
    t.get({ action: "day", code: "WESELE28" });
    expect(t.reads["Zaproszenia"]).toBe(1);
  });
  it("song: tylko w dniu wesela; zapis w zakładce „Piosenki” z safeCell", () => {
    const t = setup(props);
    expect(t.post(song("ABC2345"))).toEqual({ ok: false, error: "forbidden" });
    t.dates.today = "2028-08-18";
    expect(t.post(song("abc2345", "=HACK()", "@Ala"))).toEqual({ ok: true });
    expect(t.post(song("WESELE28", "Sweet Caroline", ""))).toEqual({ ok: true });
    const rows = t.sheets.tabs["Piosenki"];
    expect(rows[0]).toEqual(["Czas", "Kod", "Od kogo", "Utwór", "Zagrane", "Id"]);
    expect(rows[1].slice(1, 5)).toEqual(["ABC2345", "'@Ala", "'=HACK()", ""]);
    expect(rows[2].slice(1, 5)).toEqual(["WESELE28", "", "Sweet Caroline", ""]);
    expect(rows[1][5]).not.toBe(rows[2][5]);
    expect(t.formats["Piosenki"]).toBe("C:D=@"); // „7/11” zostaje tytułem, nie datą
    const n = setup({ EVENT_CODE: "WESELE28" }); // brak WEDDING_DATE
    n.dates.today = "2028-08-18";
    expect(n.post(song("ABC2345"))).toEqual({ ok: false, error: "forbidden" });
  });
  it("song: obcy kod -> forbidden, pusty lub za długi utwór -> server", () => {
    const t = setup(props);
    t.dates.today = "2028-08-18";
    expect(t.post(song("ZZZZZZZ"))).toEqual({ ok: false, error: "forbidden" });
    expect(t.post(song("ABC2345", "  ")).error).toBe("server");
    expect(t.post(song("ABC2345", "x".repeat(201))).error).toBe("server");
    expect(t.sheets.tabs["Piosenki"]).toBeUndefined();
  });
  it("song: limit 20 na kod osobisty i 300 na kod wydarzenia w 10 min", () => {
    const t = setup(props);
    t.dates.today = "2028-08-18";
    for (let i = 0; i < 20; i++) expect(t.post(song("ABC2345")).ok).toBe(true);
    expect(t.post(song("ABC2345")).error).toBe("rate_limited");
    for (let i = 0; i < 300; i++) expect(t.post(song("WESELE28")).ok).toBe(true);
    expect(t.post(song("WESELE28")).error).toBe("rate_limited");
  });
  it("dj: zły lub brak klucza -> forbidden; list i mark", () => {
    const t = setup(props);
    t.dates.today = "2028-08-18";
    t.post(song("ABC2345", "Pierwsza"));
    t.post(song("WESELE28", "Druga", "Stół 3"));
    expect(t.post({ action: "dj", op: "list", key: "ZLYKLUCZ1234" })).toEqual({ ok: false, error: "forbidden" });
    expect(setup({}).post({ action: "dj", op: "list", key: "" })).toEqual({ ok: false, error: "forbidden" });
    const list = t.post({ action: "dj", op: "list", key: "djkey2345678" });
    expect(list.ok).toBe(true);
    expect(list.songs.map((s: any) => [s.song, s.from, s.played])).toEqual([["Pierwsza", "Anna", false], ["Druga", "Stół 3", false]]);
    expect(new Date(list.songs[0].createdAt).toISOString()).toBe(list.songs[0].createdAt);
    const id = list.songs[1].id;
    expect(t.post({ action: "dj", op: "mark", key: "DJKEY2345678", id, played: true })).toEqual({ ok: true });
    expect(t.post({ action: "dj", op: "list", key: "DJKEY2345678" }).songs[1].played).toBe(true);
    expect(t.post({ action: "dj", op: "mark", key: "DJKEY2345678", id, played: false })).toEqual({ ok: true });
    expect(t.post({ action: "dj", op: "list", key: "DJKEY2345678" }).songs[1].played).toBe(false);
    expect(t.post({ action: "dj", op: "mark", key: "DJKEY2345678", id: "brak", played: true }).error).toBe("not_found");
  });
  it("rsvp z poprawinami: 2 kolumny za JSON, Aktualna i JSON na swoich miejscach", () => {
    const t = setup(props);
    t.inv[0].push("Poprawiny");
    t.inv[1].push("TAK");
    const r = { ...answer(true), afterParty: { wanted: true, persons: 1 } };
    expect(t.post({ action: "rsvp", code: "ABC2345", response: r }).ok).toBe(true);
    const row = t.resp[1];
    expect(row).toHaveLength(20);
    expect(row[13]).toBe("TAK");
    expect(JSON.parse(row[14] as string).afterParty).toEqual({ wanted: true, persons: 1 });
    expect(row.slice(15, 17)).toEqual(["TAK", 1]);
    expect(t.get({ action: "invitation", code: "ABC2345" }).invitation.response.afterParty.persons).toBe(1);
  });
});
