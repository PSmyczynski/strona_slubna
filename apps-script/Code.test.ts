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
  const mkSheet = (rows: Row[]) => ({
    getLastRow: () => rows.length,
    getDataRange: () => ({ getValues: () => rows }),
    getRange: (r: number, c: number, n = 1, w = 1) => ({
      getValues: () => rows.slice(r - 1, r - 1 + n).map((x) => x.slice(c - 1, c - 1 + w)),
      setValues: (v: Row[]) => v.forEach((x, i) => x.forEach((y, j) => (rows[r - 1 + i][c - 1 + j] = y))),
    }),
    appendRow: (x: Row) => void rows.push(x),
  });
  const drive: any[] = [];
  const cache = new Map<string, string>();
  const expiry = new Map<string, number>();
  const clock = { now: 1_800_000_000_000 }; // wielokrotność 600000 = początek okna 10 min
  const alive = (k: string) => cache.has(k) && (expiry.get(k) ?? Infinity) > clock.now;
  const driveListings = { n: 0 };
  const sandbox: any = {
    module: undefined,
    console,
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (s: string) => ({ s, setMimeType() { return this; } }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (n === "Zaproszenia" ? mkSheet(inv) : n === "Odpowiedzi" ? mkSheet(resp) : null) }),
      flush() {},
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => (alive(k) ? cache.get(k)! : null),
        put: (k: string, v: string, ttl?: number) => {
          cache.set(k, v);
          if (ttl) expiry.set(k, clock.now + ttl * 1000); else expiry.delete(k);
        },
        remove: (k: string) => void (cache.delete(k), expiry.delete(k)),
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: "SHA_256" }, Charset: { UTF_8: "UTF_8" },
      computeDigest: (_a: string, s: string) => Array.from(createHash("sha256").update(s, "utf8").digest()).map((x) => (x > 127 ? x - 256 : x)),
      computeHmacSha256Signature: (m: string, k: string) => Array.from(createHmac("sha256", k).update(m, "utf8").digest()).map((x) => (x > 127 ? x - 256 : x)),
      getUuid: () => randomUUID(),
      formatDate: () => "2028-01-01", base64Decode: (b: string) => Array.from(Buffer.from(b, "base64")).map((x) => (x > 127 ? x - 256 : x)), newBlob: (bytes: number[], mime: string, name: string) => ({ bytes, mime, name }) },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "LINK" }, Permission: { VIEW: "VIEW" },
      getFolderById: (id: string) => {
        if (id !== "FOLDER") throw new Error("Brak folderu");
        return {
          getFiles: () => { driveListings.n++; let i = 0; return { hasNext: () => i < drive.length, next: () => drive[i++] }; },
          createFile: (blob: any) => {
            const f: any = { id: "f" + (drive.length + 1), blob, desc: "", sharing: null, created: new Date("2028-08-18T12:00:00Z"),
              getId() { return this.id; }, getDescription() { return this.desc; }, setDescription(d: string) { this.desc = d; },
              setSharing(a: string, p: string) { this.sharing = [a, p]; }, getDateCreated() { this.dateCalls = (this.dateCalls ?? 0) + 1; return this.created; },
              trashed: false, isTrashed() { return this.trashed; } };
            drive.push(f); return f;
          },
        };
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => void (props[k] = v) }) },
  };
  const src = ["Logic.js", "Code.js"].map((f) => readFileSync(resolve(process.cwd(), "apps-script", f), "utf8")).join("\n");
  runInNewContext(src, sandbox);
  sandbox.nowMs_ = () => clock.now;
  const get = (p: Record<string, string>) => JSON.parse(sandbox.doGet({ parameter: p }).s);
  const post = (b: unknown) => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(b) } }).s);
  return { get, post, resp, drive, inv, props, sandbox, cache, clock, driveListings };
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

  it("kod wydarzenia dodaje zdjęcie: nazwa, opis, udostępnienie, odpowiedź", () => {
    const t = setup(props);
    const r = t.post(up("wesele28"));
    expect(r.ok).toBe(true);
    expect(r.photo).toMatchObject({
      id: "f1", author: "Anna",
      thumbUrl: "https://drive.google.com/thumbnail?id=f1&sz=w600",
      fullUrl: "https://drive.google.com/thumbnail?id=f1&sz=w2000",
    });
    expect(typeof r.photo.createdAt).toBe("string");
    expect(t.drive[0].desc).toBe("Anna");
    expect(t.drive[0].sharing).toEqual(["LINK", "VIEW"]);
    expect(t.drive[0].blob.name).toMatch(/^\d{8}-\d{6}_Anna\.jpg$/);
    expect(t.drive[0].blob.mime).toBe("image/jpeg");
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
  it("brak PHOTOS_FOLDER_ID lub zły folder -> server", () => {
    expect(setup({ EVENT_CODE: "WESELE28" }).post(up("WESELE28"))).toMatchObject({ ok: false, error: "server" });
    expect(setup({ EVENT_CODE: "WESELE28", PHOTOS_FOLDER_ID: "ZLY" }).get({ action: "photos", code: "WESELE28" }).error).toBe("server");
  });
  it("za duży base64 (>4 MB), zły mime i nie-JPEG -> server", () => {
    const t = setup(props);
    expect(t.post(up("WESELE28", { base64: "A".repeat(4 * 1024 * 1024 + 1) })).error).toBe("server");
    expect(t.post(up("WESELE28", { mime: "image/png" })).error).toBe("server");
    expect(t.post(up("WESELE28", { base64: Buffer.from("hello world").toString("base64") })).error).toBe("server");
    expect(t.post(up("WESELE28", { base64: "" })).error).toBe("server");
    expect(t.drive).toHaveLength(0);
  });
  it("lista: od najnowszych, z autorem", () => {
    const t = setup(props);
    t.post(up("WESELE28", { author: "Pierwszy" }));
    t.post(up("WESELE28", { author: "Drugi" }));
    t.drive[1].created = new Date("2028-08-18T13:00:00Z");
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(r.ok).toBe(true);
    expect(r.photos.map((p: any) => p.author)).toEqual(["Drugi", "Pierwszy"]);
    expect(r.photos[0].thumbUrl).toContain("sz=w600");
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
    t.post(up("WESELE28", { author: "Pierwszy" }));
    t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(1);
    t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(1); // z cache
    t.clock.now += 31_000;
    t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(2); // wygasł
    t.post(up("WESELE28", { author: "Drugi" }));
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(3); // unieważniony po wysyłce
    expect(r.photos.map((p: any) => p.author)).toContain("Drugi");
  });
  it("lista: nie cache'uje odpowiedzi > 90 KB", () => {
    const t = setup(props);
    for (let i = 0; i < 500; i++) {
      if (i % 250 === 0) t.clock.now += 600_000; // omiń limit wysyłek
      t.post(up("WESELE28", { author: "A".repeat(40) }));
    }
    t.get({ action: "photos", code: "WESELE28" });
    const before = t.driveListings.n;
    t.get({ action: "photos", code: "WESELE28" });
    expect(t.driveListings.n).toBe(before + 1);
  });
  it("lista: pomija pliki z kosza", () => {
    const t = setup(props);
    t.post(up("WESELE28", { author: "Zostaje" }));
    t.post(up("WESELE28", { author: "Usuniete" }));
    t.drive[1].trashed = true;
    const r = t.get({ action: "photos", code: "WESELE28" });
    expect(r.photos.map((p: any) => p.author)).toEqual(["Zostaje"]);
  });
  it("lista: getDateCreated raz na plik", () => {
    const t = setup(props);
    t.post(up("WESELE28"));
    t.drive[0].dateCalls = 0;
    t.get({ action: "photos", code: "WESELE28" });
    expect(t.drive[0].dateCalls).toBe(1);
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
});
