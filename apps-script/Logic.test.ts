import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { resolve } from "node:path";

const sandbox: { module: { exports: Record<string, any> } } = { module: { exports: {} } };
runInNewContext(readFileSync(resolve(process.cwd(), "apps-script/Logic.js"), "utf8"), sandbox);
const L = sandbox.module.exports;

const inv = {
  code: "ABC2345",
  envelopeName: "Rodzina Kowalskich",
  people: [
    { id: "p1", name: "Anna Kowalska" },
    { id: "p2", name: "Tomek Kowalski" },
    { id: "p3", name: "Zosia Kowalska" },
  ],
  plusOne: false,
  bus: true,
  lodging: true,
  response: null,
};
const okResp = () => ({
  attendance: { p1: true, p2: true, p3: false },
  companion: null,
  bus: { wanted: true, seats: 2, stop: "Wrocław" },
  lodging: { wanted: true, persons: 2, notes: "pokój z łóżeczkiem" },
  notes: "Do zobaczenia",
});

describe("parseFlag", () => {
  it.each(["tak", " TAK ", "Tak", "x", 1, true])("true dla %j", (v) => expect(L.parseFlag(v)).toBe(true));
  it.each(["", "nie", null, undefined, 0, false])("false dla %j", (v) => expect(L.parseFlag(v)).toBe(false));
});

describe("generateCode", () => {
  it("7 znaków z alfabetu", () => {
    const c = L.generateCode(new Set(), Math.random);
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
  });
  it("nie powtarza istniejącego", () => {
    const seq = [0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    let i = 0;
    const rand = () => seq[i++ % seq.length];
    const first = L.generateCode(new Set(), () => 0);
    expect(L.generateCode(new Set([first]), rand)).not.toBe(first);
  });
});

describe("rowToInvitation", () => {
  const row = {
    Kod: "ABC2345",
    "Na kopercie": "Rodzina Kowalskich",
    "Osoba 1": "Anna Kowalska",
    "Osoba 2": "",
    "Osoba 3": " Tomek Kowalski ",
    "+1": "TAK",
    Autobus: "tak",
    Nocleg: "",
    Notatki: "tajne",
    Link: "x",
  };
  it("pomija puste osoby, zachowuje id kolumny", () => {
    const r = L.rowToInvitation(row, null);
    expect(r.people).toEqual([
      { id: "p1", name: "Anna Kowalska" },
      { id: "p3", name: "Tomek Kowalski" },
    ]);
    expect(r.plusOne).toBe(true);
    expect(r.bus).toBe(true);
    expect(r.lodging).toBe(false);
    expect(r.response).toBeNull();
  });
  it("nie zwraca pól spoza Invitation", () => {
    const r = L.rowToInvitation(row, null);
    expect(Object.keys(r).sort()).toEqual(
      ["bus", "code", "envelopeName", "lodging", "people", "plusOne", "response"],
    );
    expect(JSON.stringify(r)).not.toContain("tajne");
  });
});

describe("responseToRow", () => {
  const now = new Date("2028-01-02T10:00:00Z");
  it("buduje wiersz w kolejności kolumn", () => {
    const r = okResp();
    const row = L.responseToRow("ABC2345", r, inv, now);
    expect(row).toHaveLength(15);
    expect(row[0]).toBe(now.toISOString());
    expect(row[1]).toBe("ABC2345");
    expect(row[2]).toBe("Rodzina Kowalskich");
    expect(row[3]).toBe("Anna Kowalska, Tomek Kowalski");
    expect(row[4]).toBe("Zosia Kowalska");
    expect(row[5]).toBe("");
    expect(row[6]).toBe("TAK");
    expect(row[7]).toBe(2);
    expect(row[8]).toBe("Wrocław");
    expect(row[9]).toBe("TAK");
    expect(row[10]).toBe(2);
    expect(row[11]).toBe("pokój z łóżeczkiem");
    expect(row[12]).toBe("Do zobaczenia");
    expect(row[13]).toBe("TAK");
    expect(JSON.parse(row[14]).attendance.p1).toBe(true);
  });
  it("brak autobusu/noclegu", () => {
    const r = { ...okResp(), bus: null, lodging: null, companion: "Jan" };
    const row = L.responseToRow("ABC2345", r, inv, now);
    expect(row[5]).toBe("Jan");
    expect(row[6]).toBe("NIE");
    expect(row[7]).toBe("");
    expect(row[9]).toBe("NIE");
  });
});

describe("safeCell", () => {
  it("neutralizuje formuły", () => {
    expect(L.safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(L.safeCell("+48 123")).toBe("'+48 123");
    expect(L.safeCell("zwykły")).toBe("zwykły");
    expect(L.safeCell("2 osoby")).toBe("2 osoby");
    expect(L.safeCell("	x")).toBe("'	x");
    const row = L.responseToRow("ABC2345", { ...okResp(), notes: "=1+1" }, inv, new Date());
    expect(row[12]).toBe("'=1+1");
  });
});

describe("validateResponse", () => {
  it("akceptuje poprawną", () => expect(L.validateResponse(okResp(), inv)).toBeNull());
  it("odrzuca nie-obiekt", () => expect(L.validateResponse(null, inv)).not.toBeNull());
  it("odrzuca companion przy plusOne=false", () =>
    expect(L.validateResponse({ ...okResp(), companion: "Jan" }, inv)).not.toBeNull());
  it("akceptuje companion przy plusOne=true", () =>
    expect(L.validateResponse({ ...okResp(), companion: "Jan" }, { ...inv, plusOne: true })).toBeNull());
  it("odrzuca nieznane id", () => {
    const r = okResp();
    r.attendance = { ...r.attendance, p9: true };
    expect(L.validateResponse(r, inv)).not.toBeNull();
  });
  it("odrzuca brak odpowiedzi dla osoby", () => {
    const r = okResp();
    delete (r.attendance as any).p3;
    expect(L.validateResponse(r, inv)).not.toBeNull();
  });
  it("odrzuca nie-boolean", () => {
    const r: any = okResp();
    r.attendance.p1 = "tak";
    expect(L.validateResponse(r, inv)).not.toBeNull();
  });
  it("odrzuca autobus gdy zaproszenie go nie ma", () =>
    expect(L.validateResponse(okResp(), { ...inv, bus: false })).not.toBeNull());
  it("odrzuca nocleg gdy zaproszenie go nie ma", () =>
    expect(L.validateResponse(okResp(), { ...inv, lodging: false })).not.toBeNull());
  it("odrzuca miejsca spoza zakresu", () => {
    const a = okResp();
    a.bus.seats = 0;
    expect(L.validateResponse(a, inv)).not.toBeNull();
    a.bus.seats = 4; // 3 osoby, brak +1
    expect(L.validateResponse(a, inv)).not.toBeNull();
    expect(L.validateResponse(a, { ...inv, plusOne: true })).toBeNull();
  });
  it("akceptuje autobus bez przystanku (pusta lista w config)", () => {
    const b = okResp();
    b.bus.stop = null as any;
    expect(L.validateResponse(b, inv)).toBeNull();
    b.bus.stop = 5 as any;
    expect(L.validateResponse(b, inv)).not.toBeNull();
  });
  it("odrzuca autobus/nocleg gdy nikt nie przychodzi", () => {
    const r = okResp();
    r.attendance = { p1: false, p2: false, p3: false };
    expect(L.validateResponse(r, inv)).not.toBeNull();
    r.bus.wanted = false;
    r.lodging.wanted = false;
    expect(L.validateResponse(r, inv)).toBeNull();
  });
  it("odrzuca zbyt długie uwagi", () =>
    expect(L.validateResponse({ ...okResp(), notes: "x".repeat(2001) }, inv)).not.toBeNull());
});

describe("normalizeResponse", () => {
  it("usuwa dodatkowe pola", () => {
    const r: any = okResp();
    r.bus.evil = 1;
    r.lodging.evil = 1;
    const n = L.normalizeResponse(r, inv);
    expect(Object.keys(n.bus).sort()).toEqual(["seats", "stop", "wanted"]);
    expect(Object.keys(n.lodging).sort()).toEqual(["notes", "persons", "wanted"]);
  });
  it("nikt nie przychodzi -> brak towarzysza, autobusu, noclegu", () => {
    const r: any = { ...okResp(), companion: "Jan", attendance: { p1: false, p2: false, p3: false } };
    r.bus.wanted = false;
    r.lodging.wanted = false;
    const n = L.normalizeResponse(r, { ...inv, plusOne: true });
    expect(n.companion).toBeNull();
    expect(n.bus.wanted).toBe(false);
    expect(n.lodging.wanted).toBe(false);
  });
});

describe("rateLimitOk", () => {
  it("max 20", () => {
    expect(L.rateLimitOk(0)).toBe(true);
    expect(L.rateLimitOk(19)).toBe(true);
    expect(L.rateLimitOk(20)).toBe(false);
  });
});

describe("deadlinePassed", () => {
  it("włącznie do 23:59 Warszawa", () => {
    expect(L.deadlinePassed("2028-06-01", new Date("2028-06-01T21:30:00Z"))).toBe(false); // 23:30 CEST
    expect(L.deadlinePassed("2028-06-01", new Date("2028-06-01T22:00:00Z"))).toBe(true); // 00:00 2.06
    expect(L.deadlinePassed("", new Date())).toBe(false);
    expect(L.deadlinePassed("30.06.2028", new Date("2030-01-01"))).toBe(false);
  });
});

describe("photoAccessOk", () => {
  it("kod wydarzenia lub istniejące zaproszenie", () => {
    expect(L.photoAccessOk("WESELE28", "WESELE28", false)).toBe(true);
    expect(L.photoAccessOk("XYZ", "WESELE28", false)).toBe(false);
    expect(L.photoAccessOk("XYZ", "WESELE28", true)).toBe(true);
  });
  it("normalizacja jak na froncie (trim + wielkie litery)", () => {
    expect(L.photoAccessOk(" wesele28 ", "WESELE28", false)).toBe(true);
    expect(L.photoAccessOk("WESELE28", " wesele28", false)).toBe(true);
  });
  it("brak EVENT_CODE nie otwiera dostępu pustym kodem", () => {
    expect(L.photoAccessOk("", "", false)).toBe(false);
    expect(L.photoAccessOk("ABC", "", false)).toBe(false);
  });
});

describe("photoFileName", () => {
  const now = new Date("2028-08-18T15:30:42Z");
  it("czas_autor.jpg", () => {
    expect(L.photoFileName(now, "Anna Kowalska")).toBe("20280818-153042_Anna Kowalska.jpg");
  });
  it("usuwa / i .. oraz znaki specjalne", () => {
    const n = L.photoFileName(now, "../../etc/passwd");
    expect(n).not.toContain("/");
    expect(n).not.toContain("..");
    expect(n).not.toContain(".jpg.jpg");
    expect(n.endsWith(".jpg")).toBe(true);
    expect(n.slice(0, -4)).not.toContain(".");
  });
  it("zachowuje polskie litery, ucina do 40 znaków, pusty autor -> gosc", () => {
    expect(L.photoFileName(now, "Żółć Łukasz")).toContain("Żółć Łukasz");
    const long = L.photoFileName(now, "a".repeat(100));
    expect(long).toBe("20280818-153042_" + "a".repeat(40) + ".jpg");
    expect(L.photoFileName(now, "  ")).toBe("20280818-153042_gosc.jpg");
    expect(L.photoFileName(now, null)).toBe("20280818-153042_gosc.jpg");
  });
});

describe("limity zdjęć", () => {
  it("kod osobisty: 60 wysyłek i 60 odczytów", () => {
    expect(L.photoRateLimitOk(59, "upload", false)).toBe(true);
    expect(L.photoRateLimitOk(60, "upload", false)).toBe(false);
    expect(L.photoRateLimitOk(59, "list", false)).toBe(true);
    expect(L.photoRateLimitOk(60, "list", false)).toBe(false);
  });
  it("kod wydarzenia: 300 wysyłek, 2000 odczytów", () => {
    expect(L.photoRateLimitOk(299, "upload", true)).toBe(true);
    expect(L.photoRateLimitOk(300, "upload", true)).toBe(false);
    expect(L.photoRateLimitOk(1999, "list", true)).toBe(true);
    expect(L.photoRateLimitOk(2000, "list", true)).toBe(false);
  });
  it("rateBucketKey: stałe okno", () => {
    expect(L.rateBucketKey("rlp_", "ABC", 1_800_000_000_000, 600)).toBe("rlp_ABC_3000000");
    expect(L.rateBucketKey("rlp_", "ABC", 1_800_000_599_999, 600)).toBe("rlp_ABC_3000000");
    expect(L.rateBucketKey("rlp_", "ABC", 1_800_000_600_000, 600)).toBe("rlp_ABC_3000001");
  });
});

import { createHash, createHmac } from "node:crypto";
const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
const hmac = (m: string, k: string) => createHmac("sha256", k).update(m, "utf8").digest("hex");

describe("hasło i token panelu", () => {
  it("hashPassword deterministyczny, zależny od soli i hasła", () => {
    const a = L.hashPassword("HasloTestowe123", "sol", sha);
    expect(a).toBe(L.hashPassword("HasloTestowe123", "sol", sha));
    expect(a).not.toBe(L.hashPassword("HasloTestowe123", "inna", sha));
    expect(a).not.toBe(L.hashPassword("HasloTestowe124", "sol", sha));
    expect(a).not.toContain("HasloTestowe123");
  });
  it("safeEqual", () => {
    expect(L.safeEqual("abc", "abc")).toBe(true);
    expect(L.safeEqual("abc", "abd")).toBe(false);
    expect(L.safeEqual("abc", "abcd")).toBe(false);
  });
  it("verifyToken: ważny, wygasły, zły sekret, śmieci", () => {
    const t0 = 1_800_000_000_000;
    const tok = L.makeToken(t0 + 1000, "s", hmac);
    expect(L.verifyToken(tok, t0, "s", hmac)).toBe(true);
    expect(L.verifyToken(tok, t0 + 2000, "s", hmac)).toBe(false);
    expect(L.verifyToken(tok, t0, "inny", hmac)).toBe(false);
    expect(L.verifyToken(tok, t0, "", hmac)).toBe(false);
    for (const bad of ["abc", null, undefined, 5, "1.2.3", ""]) expect(L.verifyToken(bad, t0, "s", hmac)).toBe(false);
    expect(L.verifyToken(String(t0 + 99999) + "." + tok.split(".")[1], t0, "s", hmac)).toBe(false);
  });
  it("loginAllowed", () => {
    expect(L.loginAllowed(4)).toBe(true);
    expect(L.loginAllowed(5)).toBe(false);
  });
});

describe("zaproszenia w panelu", () => {
  const good = () => ({ envelopeName: "Kowalscy", slots: ["Anna", "", "Tomek", "", "", "", "", ""], plusOne: false, bus: true, lodging: false, notes: "" });
  it("validateInvitationInput", () => {
    expect(L.validateInvitationInput(good())).toBeNull();
    expect(L.validateInvitationInput({ ...good(), envelopeName: "  " })).toEqual(expect.any(String));
    expect(L.validateInvitationInput({ ...good(), slots: ["", "", "", "", "", "", "", ""] })).toEqual(expect.any(String));
    expect(L.validateInvitationInput({ ...good(), slots: ["Anna"] })).toEqual(expect.any(String));
    expect(L.validateInvitationInput({ ...good(), slots: ["a".repeat(101), "", "", "", "", "", "", ""] })).toEqual(expect.any(String));
    expect(L.validateInvitationInput(null)).toEqual(expect.any(String));
    expect(L.validateInvitationInput({ ...good(), bus: "TAK" })).toEqual(expect.any(String));
  });
  it("adminCells zachowuje puste sloty i chroni formuły", () => {
    const c = L.adminCells({ ...good(), notes: "=SUMA()" });
    expect(c["Osoba 1"]).toBe("Anna");
    expect(c["Osoba 2"]).toBe("");
    expect(c["Osoba 3"]).toBe("Tomek");
    expect(c["Notatki"]).toBe("'=SUMA()");
    expect(c["Autobus"]).toBe("TAK");
    expect(c["Nocleg"]).toBe("NIE");
    expect(c["Kod"]).toBeUndefined();
  });
  it("isDeletedRow", () => {
    expect(L.isDeletedRow({ "Usunięte": "2027-05-01" })).toBe(true);
    expect(L.isDeletedRow({ "Usunięte": "" })).toBe(false);
    expect(L.isDeletedRow({})).toBe(false);
  });
  it("rowToAdminInvitation: 8 slotów z pustymi pozycjami", () => {
    const r = L.rowToAdminInvitation({ Kod: "ABC", "Na kopercie": "K", "Osoba 1": "Anna", "Osoba 3": "Tomek", "+1": "TAK" }, null);
    expect(r.slots).toEqual(["Anna", "", "Tomek", "", "", "", "", ""]);
    expect(r.plusOne).toBe(true);
    expect(r.response).toBeNull();
    expect(r.respondedAt).toBeNull();
  });
  it("linkFormula i columnLetter", () => {
    expect(L.linkFormula("https://x.pl", "A", 5)).toBe('="https://x.pl/?z="&A5');
    expect(L.columnLetter(1)).toBe("A");
    expect(L.columnLetter(27)).toBe("AA");
  });
});

describe("validateAdminPassword", () => {
  it("min 12, max 200, nie same spacje, bez przycinania", () => {
    expect(L.validateAdminPassword("HasloTestowe123")).toBeNull();
    expect(L.validateAdminPassword("a".repeat(12))).toBeNull();
    expect(L.validateAdminPassword("a".repeat(200))).toBeNull();
    expect(L.validateAdminPassword("a".repeat(11))).toEqual(expect.any(String));
    expect(L.validateAdminPassword("a".repeat(201))).toEqual(expect.any(String));
    expect(L.validateAdminPassword(" ".repeat(20))).toEqual(expect.any(String));
    expect(L.validateAdminPassword("   krótkie   ")).toBeNull(); // 12 znaków wliczając spacje
    expect(L.validateAdminPassword(null)).toEqual(expect.any(String));
  });
});

describe("zakładka „Zdjęcia”: lista, części cache, uploadId", () => {
  it("photoListFromRows: pomija usunięte i puste ID, sortuje od najnowszych, daty jako ISO", () => {
    const rows = [
      [new Date("2028-08-18T12:00:00Z"), "a", "Ala", "WESELE28", ""],
      ["2028-08-18T14:00:00.000Z", "b", "", "ABC2345", ""],
      [new Date("2028-08-18T13:00:00Z"), "c", "Ola", "WESELE28", "TAK"],
      [new Date("2028-08-18T15:00:00Z"), "", "Pusty", "WESELE28", ""],
      [new Date("2028-08-18T11:00:00Z"), 42, 7, "WESELE28", ""],
    ];
    expect(L.photoListFromRows(rows)).toEqual([
      { id: "b", author: "", createdAt: "2028-08-18T14:00:00.000Z" },
      { id: "a", author: "Ala", createdAt: "2028-08-18T12:00:00.000Z" },
      { id: "42", author: "7", createdAt: "2028-08-18T11:00:00.000Z" },
    ]);
  });
  it("splitChunks: części nie dłuższe niż limit, sklejone dają całość", () => {
    const s = "x".repeat(250);
    const parts = L.splitChunks(s, 100);
    expect(parts.map((p: string) => p.length)).toEqual([100, 100, 50]);
    expect(parts.join("")).toBe(s);
    expect(L.splitChunks("", 100)).toEqual([""]);
  });
  it("validUploadId: 8–64 znaki [A-Za-z0-9_-]", () => {
    expect(L.validUploadId("u-1234567890")).toBe(true);
    expect(L.validUploadId("3f2a9c1e-7b4d-4e8a-9f00-123456789abc")).toBe(true);
    expect(L.validUploadId("krótki")).toBe(false);
    expect(L.validUploadId("a".repeat(65))).toBe(false);
    expect(L.validUploadId("ma spacje 123")).toBe(false);
    expect(L.validUploadId(12345678)).toBe(false);
    expect(L.validUploadId(undefined)).toBe(false);
  });
});

describe("asciiJson", () => {
  it("znaki spoza ASCII jako kody \\u (liczba znaków = liczba bajtów w cache), JSON.parse odtwarza całość", () => {
    const v = [{ author: "Łucja z Ćmielowa — „ślub”" }];
    const s = L.asciiJson(v);
    expect(/^[\x00-\x7e]*$/.test(s)).toBe(true);
    expect(JSON.parse(s)).toEqual(v);
    expect(L.asciiJson({ a: "x" })).toBe('{"a":"x"}');
  });
});
