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
      ["afterParty", "bus", "code", "envelopeName", "lodging", "people", "plusOne", "response"],
    );
    expect(JSON.stringify(r)).not.toContain("tajne");
  });
});

describe("responseToRow", () => {
  const now = new Date("2028-01-02T10:00:00Z");
  it("buduje wiersz w kolejności kolumn", () => {
    const r = okResp();
    const row = L.responseToRow("ABC2345", r, inv, now);
    expect(row).toHaveLength(20);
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

describe("poprawiny w zaproszeniu i RSVP", () => {
  const ap = { ...inv, afterParty: true };
  it("rowToInvitation i rowToAdminInvitation czytają „Poprawiny”", () => {
    expect(L.rowToInvitation({ Kod: "A", "Osoba 1": "Ala", Poprawiny: "TAK" }, null).afterParty).toBe(true);
    expect(L.rowToInvitation({ Kod: "A", "Osoba 1": "Ala" }, null).afterParty).toBe(false);
    expect(L.rowToAdminInvitation({ Kod: "A", Poprawiny: "tak" }, null).afterParty).toBe(true);
  });
  it("adminCells zapisuje flagę, validateInvitationInput wymaga tak/nie", () => {
    const good = { envelopeName: "K", slots: ["Anna", "", "", "", "", "", "", ""], plusOne: false, bus: false, lodging: false, notes: "" };
    expect(L.adminCells({ ...good, afterParty: true })["Poprawiny"]).toBe("TAK");
    expect(L.adminCells(good)["Poprawiny"]).toBe("NIE");
    expect(L.validateInvitationInput({ ...good, afterParty: true })).toBeNull();
    expect(L.validateInvitationInput({ ...good, afterParty: "TAK" })).toEqual(expect.any(String));
  });
  it("validateResponse: who — tylko znane osoby (+1 z osobą towarzyszącą), tak/nie, persons = liczba „tak”", () => {
    const r = (who: unknown, persons: number, wanted = persons > 0) => ({ ...okResp(), afterParty: { wanted, persons, who } });
    expect(L.validateResponse(r({ p1: true, p2: false, p3: true }, 2), ap)).toBeNull();
    expect(L.validateResponse(r({ p1: true }, 2), ap)).toEqual(expect.any(String)); // persons ≠ liczba true
    expect(L.validateResponse(r({ p1: true }, 1, false), ap)).toEqual(expect.any(String)); // wanted ≠ persons > 0
    expect(L.validateResponse(r({ p9: true }, 1), ap)).toEqual(expect.any(String));
    expect(L.validateResponse(r({ constructor: true }, 1), ap)).toEqual(expect.any(String));
    expect(L.validateResponse(r({ p1: "tak" }, 0), ap)).toEqual(expect.any(String));
    expect(L.validateResponse(r([true], 1), ap)).toEqual(expect.any(String));
    expect(L.validateResponse(r({ "+1": true }, 1), { ...ap, plusOne: true })).toEqual(expect.any(String)); // bez imienia
    expect(L.validateResponse({ ...r({ "+1": true }, 1), companion: "Jan" }, { ...ap, plusOne: true })).toBeNull();
    expect(L.validateResponse(r({ p1: true }, 1), inv)).toEqual(expect.any(String)); // bez flagi
    expect(L.validateResponse(r({ p1: false }, 0), inv)).toBeNull();
    // nikt na weselu, ktoś na poprawinach — dozwolone
    const none = { attendance: { p1: false, p2: false, p3: false }, companion: null, bus: null, lodging: null, notes: "" };
    expect(L.validateResponse({ ...none, afterParty: { wanted: true, persons: 1, who: { p3: true } } }, ap)).toBeNull();
  });
  it("validateResponse: stara postać bez who — 1…osoby z zaproszenia (+ towarzysząca), bez wymogu obecności na weselu", () => {
    const r = { ...okResp(), afterParty: { wanted: true, persons: 3 } };
    expect(L.validateResponse(r, ap)).toBeNull();
    expect(L.validateResponse(r, inv)).toEqual(expect.any(String)); // bez flagi
    expect(L.validateResponse({ ...r, afterParty: { wanted: true, persons: 4 } }, ap)).toEqual(expect.any(String));
    expect(L.validateResponse({ ...r, afterParty: { wanted: true, persons: 0 } }, ap)).toEqual(expect.any(String));
    expect(L.validateResponse({ ...r, companion: "Jan", afterParty: { wanted: true, persons: 4 } }, { ...ap, plusOne: true })).toBeNull();
    expect(L.validateResponse({ ...okResp(), afterParty: { wanted: false, persons: 0 } }, inv)).toBeNull();
    expect(L.validateResponse({ ...okResp(), afterParty: { wanted: "tak" } }, ap)).toEqual(expect.any(String));
  });
  it("normalizeResponse i responseToRow: who oczyszczone, 2 kolumny za JSON (liczba osób)", () => {
    const r = { ...okResp(), afterParty: { wanted: true, persons: 2, who: { p1: true, p2: false, p3: true }, evil: 1 } };
    const n = L.normalizeResponse(r, ap);
    expect(n.afterParty).toEqual({ wanted: true, persons: 2, who: { p1: true, p2: false, p3: true } });
    // +1 odpada razem z osobą towarzyszącą (nikt na weselu) — persons przeliczone
    const none = { attendance: { p1: false, p2: false, p3: false }, companion: "Jan", bus: null, lodging: null, notes: "",
      afterParty: { wanted: true, persons: 2, who: { p1: true, "+1": true } } };
    expect(L.normalizeResponse(none, { ...ap, plusOne: true }).afterParty).toEqual({ wanted: true, persons: 1, who: { p1: true } });
    expect(L.normalizeResponse({ ...okResp(), afterParty: { wanted: true, persons: 2 } }, ap).afterParty).toEqual({ wanted: true, persons: 2 });
    expect(L.normalizeResponse(okResp(), ap).afterParty).toBeNull();
    const row = L.responseToRow("ABC2345", n, ap, new Date());
    expect(JSON.parse(row[14]).afterParty.who).toEqual({ p1: true, p2: false, p3: true });
    expect(row.slice(15, 17)).toEqual(["TAK", 2]);
    expect(L.responseToRow("ABC2345", okResp(), inv, new Date()).slice(15, 17)).toEqual(["NIE", ""]);
  });
});

describe("dzień wesela, Jam, piosenki", () => {
  it("isWeddingDay tylko dla równej daty", () => {
    expect(L.isWeddingDay("2028-08-18", "2028-08-18")).toBe(true);
    expect(L.isWeddingDay(" 2028-08-18 ", "2028-08-18")).toBe(true);
    expect(L.isWeddingDay("2028-08-18", "2028-08-19")).toBe(false);
    expect(L.isWeddingDay("", "2028-08-18")).toBe(false);
    expect(L.isWeddingDay("18.08.2028", "18.08.2028")).toBe(false);
  });
  it("validJamUrl: https na open.spotify.com lub spotify.link", () => {
    expect(L.validJamUrl("https://open.spotify.com/socialsession/x")).toBe("https://open.spotify.com/socialsession/x");
    expect(L.validJamUrl(" https://spotify.link/abc ")).toBe("https://spotify.link/abc");
    expect(L.validJamUrl("")).toBeNull();
    expect(L.validJamUrl(null)).toBeNull();
    expect(L.validJamUrl("http://open.spotify.com/x")).toBe(false);
    expect(L.validJamUrl("https://evil.com")).toBe(false);
    expect(L.validJamUrl("https://open.spotify.com.evil.com/x")).toBe(false);
    expect(L.validJamUrl("https://open.spotify.com@evil.com/x")).toBe(false);
    expect(L.validJamUrl(42)).toBe(false);
  });
  it("validateSong: utwór 1–200 znaków po trim, od kogo ≤ 100", () => {
    expect(L.validateSong({ song: "Dancing Queen — ABBA", from: "Ala" })).toBeNull();
    expect(L.validateSong({ song: "x".repeat(200), from: "" })).toBeNull();
    expect(L.validateSong({ song: "  ", from: "" })).toEqual(expect.any(String));
    expect(L.validateSong({ song: "x".repeat(201), from: "" })).toEqual(expect.any(String));
    expect(L.validateSong({ song: "x", from: "a".repeat(101) })).toEqual(expect.any(String));
    expect(L.validateSong({ song: 5 })).toEqual(expect.any(String));
  });
});

describe("plan sali", () => {
  const table = (o: Record<string, unknown> = {}) => ({ id: "t1", label: "1", shape: "round", x: 0.5, y: 0.5, size: 0.1, rotated: false, seats: 8, ...o });
  const doc = (o: Record<string, unknown> = {}) => ({
    hall: { imageId: null, aspect: 1.5, tables: [table(), table({ id: "t2", label: "2", shape: "rect", seats: 10 })] },
    assignments: { "ABC2345:p1": { table: "t1", seat: 0 }, "ABC2345:+1": { table: "t1", seat: 1 } },
    version: 3,
    ...o,
  });
  it("validateHallDoc przyjmuje poprawny plan", () => expect(L.validateHallDoc(doc())).toBeNull());
  it("validateHallDoc odrzuca dwa klucze na tym samym krześle i krzesło 8 przy seats: 8", () => {
    expect(L.validateHallDoc(doc({ assignments: { "A:p1": { table: "t1", seat: 0 }, "A:p2": { table: "t1", seat: 0 } } }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ assignments: { "A:p1": { table: "t1", seat: 8 } } }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ assignments: { "A:p1": { table: "t9", seat: 0 } } }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ assignments: { "A:p9": { table: "t1", seat: 0 } } }))).toEqual(expect.any(String));
  });
  it("validateHallDoc pilnuje stołów", () => {
    const bad = (t: Record<string, unknown>) => L.validateHallDoc(doc({ hall: { imageId: null, aspect: 1, tables: [table(t)] }, assignments: {} }));
    expect(bad({})).toBeNull();
    expect(bad({ seats: 0 })).toEqual(expect.any(String));
    expect(bad({ seats: 31 })).toEqual(expect.any(String));
    expect(bad({ x: 1.1 })).toEqual(expect.any(String));
    expect(bad({ y: -0.1 })).toEqual(expect.any(String));
    expect(bad({ size: 0.6 })).toEqual(expect.any(String));
    expect(bad({ size: 0.001 })).toEqual(expect.any(String));
    expect(bad({ id: "x".repeat(41) })).toEqual(expect.any(String));
    expect(bad({ label: "x".repeat(21) })).toEqual(expect.any(String));
    expect(bad({ shape: "oval" })).toEqual(expect.any(String));
    expect(bad({ rotated: "nie" })).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ hall: { imageId: null, aspect: 1, tables: [table(), table()] }, assignments: {} }))).toEqual(expect.any(String));
    const many = Array.from({ length: 101 }, (_, i) => table({ id: "t" + i }));
    expect(L.validateHallDoc(doc({ hall: { imageId: null, aspect: 1, tables: many }, assignments: {} }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ hall: { imageId: "<x>", aspect: 1, tables: [] }, assignments: {} }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ hall: { imageId: "abc_-1", aspect: 0, tables: [] }, assignments: {} }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(doc({ version: "3" }))).toEqual(expect.any(String));
    expect(L.validateHallDoc(null)).toEqual(expect.any(String));
  });
  it("validateHallDoc: znaczniki opcjonalne, poprawne przechodzą", () => {
    const withM = (markers: unknown) => L.validateHallDoc(doc({ hall: { imageId: null, aspect: 1, tables: [], markers }, assignments: {} }));
    const m = (o: Record<string, unknown> = {}) => ({ id: "m1", kind: "main", label: "", x: 0.1, y: 1, ...o });
    expect(withM(undefined)).toBeNull();
    expect(withM([])).toBeNull();
    expect(withM([m(), m({ id: "m2", kind: "other", label: "Fotobudka" }), m({ id: "m3", kind: "dj", label: "DJ Marek" })])).toBeNull();
    expect(withM([m(), m()])).toEqual(expect.any(String));                        // powtórzony id
    expect(withM([m({ id: "" })])).toEqual(expect.any(String));
    expect(withM([m({ id: "x".repeat(41) })])).toEqual(expect.any(String));
    expect(withM([m({ kind: "toilet" })])).toEqual(expect.any(String));
    expect(withM([m({ kind: "other", label: "  " })])).toEqual(expect.any(String)); // „Inne” bez nazwy
    expect(withM([m({ label: "x".repeat(21) })])).toEqual(expect.any(String));
    expect(withM([m({ label: 5 })])).toEqual(expect.any(String));
    expect(withM([m({ x: -0.01 })])).toEqual(expect.any(String));
    expect(withM([m({ y: 1.5 })])).toEqual(expect.any(String));
    expect(withM([null])).toEqual(expect.any(String));
    expect(withM("x")).toEqual(expect.any(String));
    expect(withM(Array.from({ length: 31 }, (_, i) => m({ id: "m" + i })))).toEqual(expect.any(String));
    expect(withM(Array.from({ length: 30 }, (_, i) => m({ id: "m" + i })))).toBeNull();
  });
  it("hallVersionOk tylko dla tej samej wersji", () => {
    expect(L.hallVersionOk(3, 3)).toBe(true);
    expect(L.hallVersionOk(3, 2)).toBe(false);
    expect(L.hallVersionOk(3, 4)).toBe(false);
  });

  const invs = [
    { code: "AAA", people: [{ id: "p1", name: "Łukasz Nowak" }, { id: "p3", name: "Ola Nowak" }], plusOne: true },
    { code: "BBB", people: [{ id: "p1", name: "Anna Kowalska" }], plusOne: true },
    { code: "CCC", people: [{ id: "p1", name: "Zenon Bez" }], plusOne: false },
  ];
  const latest = {
    AAA: { attendance: { p1: true, p3: false }, companion: "Ewa" },
    BBB: { attendance: { p1: true }, companion: null },
  };
  it("seatablePeople: statusy, +1 tylko z imieniem w odpowiedzi", () => {
    expect(L.seatablePeople(invs, latest)).toEqual([
      { key: "AAA:p1", code: "AAA", name: "Łukasz Nowak", status: "yes" },
      { key: "AAA:p3", code: "AAA", name: "Ola Nowak", status: "no" },
      { key: "AAA:+1", code: "AAA", name: "Ewa", status: "yes" },
      { key: "BBB:p1", code: "BBB", name: "Anna Kowalska", status: "yes" },
      { key: "CCC:p1", code: "CCC", name: "Zenon Bez", status: "pending" },
    ]);
  });
  it("buildDay: kod osobisty → mine bez odmów i osieroconych +1, directory null", () => {
    const hall = { imageId: null, aspect: 1, tables: [{ ...table(), label: "Stół 5" }] };
    const d = {
      hall,
      assignments: { "AAA:p1": { table: "t1", seat: 2 }, "AAA:p3": { table: "t1", seat: 3 }, "BBB:+1": { table: "t1", seat: 4 }, "BBB:p1": { table: "t1", seat: 5 } },
      version: 1,
    };
    const people = L.seatablePeople(invs, latest);
    const mine = L.buildDay(d, people, { code: "AAA", isEvent: false, weddingDay: true, jamUrl: "https://spotify.link/x" });
    expect(mine).toEqual({ hall, mine: [{ name: "Łukasz Nowak", table: "t1", tableLabel: "Stół 5", seat: 2 }], directory: null, jamUrl: "https://spotify.link/x" });
    const other = L.buildDay(d, people, { code: "BBB", isEvent: false, weddingDay: true, jamUrl: null });
    expect(other.mine.map((s: any) => s.name)).toEqual(["Anna Kowalska"]); // BBB:+1 bez imienia — pomijane
  });
  it("buildDay: kod wydarzenia → directory tylko w dniu wesela, posortowane po polsku", () => {
    const d = {
      hall: { imageId: null, aspect: 1, tables: [table()] },
      assignments: { "AAA:p1": { table: "t1", seat: 0 }, "AAA:+1": { table: "t1", seat: 1 }, "BBB:p1": { table: "t1", seat: 2 }, "CCC:p1": { table: "t1", seat: 3 } },
      version: 1,
    };
    const people = L.seatablePeople(invs, latest);
    const ev = L.buildDay(d, people, { code: "WESELE28", isEvent: true, weddingDay: true, jamUrl: null });
    expect(ev.mine).toEqual([]);
    expect(ev.directory.map((s: any) => s.name)).toEqual(["Anna Kowalska", "Ewa", "Łukasz Nowak", "Zenon Bez"]);
    expect(L.buildDay(d, people, { code: "WESELE28", isEvent: true, weddingDay: false, jamUrl: null }).directory).toBeNull();
  });
  it("buildDay: brak planu → hall null, puste listy; przypisanie do usuniętego stołu pomijane", () => {
    expect(L.buildDay(null, [], { code: "AAA", isEvent: false, weddingDay: true, jamUrl: null })).toEqual({ hall: null, mine: [], directory: null, jamUrl: null });
    const d = { hall: { imageId: null, aspect: 1, tables: [] }, assignments: { "AAA:p1": { table: "t1", seat: 0 } }, version: 1 };
    expect(L.buildDay(d, L.seatablePeople(invs, latest), { code: "AAA", isEvent: false, weddingDay: true, jamUrl: null }).mine).toEqual([]);
  });
});

describe("validatePlannerDoc", () => {
  const pdoc = (o: Record<string, unknown> = {}) => ({
    version: 0, budget: 9200000,
    items: [{ id: "i1", category: "Sala", name: "Sala Sarah", vendor: "", note: "", pricing: "perGuest", amount: 38000,
      payments: [{ amount: 500000, due: "2027-03-01", paid: true }, { amount: 100, due: null, paid: false }] }],
    tasks: [{ id: "t1", title: "Fotograf", due: "2027-05-18", who: "Piotr", done: false }],
    ...o,
  });
  const item = (o: Record<string, unknown>) => pdoc({ items: [{ ...pdoc().items[0], ...o }] });
  const pay = (o: Record<string, unknown>) => item({ payments: [{ amount: 1, due: null, paid: false, ...o }] });
  const task = (o: Record<string, unknown>) => pdoc({ tasks: [{ ...pdoc().tasks[0], ...o }] });

  it("przyjmuje poprawny dokument, pusty i bez budżetu", () => {
    expect(L.validatePlannerDoc(pdoc())).toBeNull();
    expect(L.validatePlannerDoc(pdoc({ budget: null }))).toBeNull();
    expect(L.validatePlannerDoc(pdoc({ items: [], tasks: [] }))).toBeNull();
  });

  it.each([
    ["budżet ujemny", pdoc({ budget: -1 })],
    ["budżet ułamkowy", pdoc({ budget: 1.5 })],
    ["budżet tekstem", pdoc({ budget: "100" })],
    ["wersja ujemna", pdoc({ version: -1 })],
    ["items nie tablica", pdoc({ items: {} })],
    ["tasks nie tablica", pdoc({ tasks: null })],
    ["151 pozycji", pdoc({ items: Array.from({ length: 151 }, (_, i) => ({ ...pdoc().items[0], id: "i" + i })) })],
    ["201 zadań", pdoc({ tasks: Array.from({ length: 201 }, (_, i) => ({ ...pdoc().tasks[0], id: "t" + i })) })],
    ["id puste", item({ id: "" })],
    ["id ze spacją", item({ id: "a b" })],
    ["id powtórzone", pdoc({ items: [pdoc().items[0], pdoc().items[0]] })],
    ["nazwa pusta", item({ name: "  " })],
    ["nazwa 81", item({ name: "x".repeat(81) })],
    ["kategoria 41", item({ category: "x".repeat(41) })],
    ["usługodawca 81", item({ vendor: "x".repeat(81) })],
    ["notatka 301", item({ note: "x".repeat(301) })],
    ["sposób nieznany", item({ pricing: "x" })],
    ["kwota ułamkowa", item({ amount: 1.5 })],
    ["kwota ujemna", item({ amount: -1 })],
    ["kwota za duża", item({ amount: 1000000001 })],
    ["11 płatności", item({ payments: Array.from({ length: 11 }, () => ({ amount: 1, due: null, paid: false })) })],
    ["płatność ujemna", pay({ amount: -1 })],
    ["termin miesiąc 13", pay({ due: "2027-13-01" })],
    ["termin 30 lutego", pay({ due: "2027-02-30" })],
    ["termin po polsku", pay({ due: "1.03.2027" })],
    ["paid tekstem", pay({ paid: "tak" })],
    ["zadanie bez tytułu", task({ title: "" })],
    ["tytuł 121", task({ title: "x".repeat(121) })],
    ["termin zadania słowem", task({ due: "jutro" })],
    ["kto 41", task({ who: "x".repeat(41) })],
    ["done liczbą", task({ done: 1 })],
    ["powtórzone id zadania", pdoc({ tasks: [pdoc().tasks[0], pdoc().tasks[0]] })],
  ])("odrzuca: %s", (_, d) => {
    expect(typeof L.validatePlannerDoc(d)).toBe("string");
  });
});

// ---- Transport: kursy dojazdu i powrotu ----
const st = (id: string, name: string, time: string | null = null) => ({ id, name, time, lat: null, lng: null });
const course = (o: Record<string, unknown>) => ({ time: null, seats: null, place: null, stops: [], ...o });
const tdocV2 = () => ({
  version: 2,
  courses: [
    course({ id: "d1", dir: "there", time: "13:30", stops: [st("w", "Wrocław, Dworzec", "14:00"), st("k", "Kąty", "14:40")] }),
    course({ id: "r1", dir: "back", time: "01:00", seats: 4, place: { name: "Sala", lat: null, lng: null }, stops: [st("rk", "Kąty"), st("rw", "Wrocław")] }),
    course({ id: "r2", dir: "back", time: "04:00", stops: [st("rw2", "Wrocław")] }),
  ],
});
const busOf = (o: Record<string, unknown>) => ({ wanted: true, seats: 2, course: "d1", stop: "w", ...o });

describe("normalizeTransportDoc", () => {
  it("stary kształt → jeden kurs dojazdu", () => {
    const s = st("a", "A");
    expect(JSON.parse(JSON.stringify(L.normalizeTransportDoc({ version: 3, stops: [s] })))).toEqual({
      version: 3,
      courses: [{ id: "dojazd", dir: "there", time: null, seats: null, place: null, stops: [s] }],
    });
  });
  it("niezapisany → courses null", () => expect(L.normalizeTransportDoc({ version: 0, stops: null }).courses).toBeNull());
  it("null → null", () => expect(L.normalizeTransportDoc(null)).toBeNull());
  it("nowy kształt bez zmian", () => expect(L.normalizeTransportDoc(tdocV2())).toEqual(tdocV2()));
});

describe("validateTransportDoc", () => {
  const one = (o: Record<string, unknown>) => ({ version: 0, courses: [course({ id: "c1", dir: "there", stops: [st("s1", "A")], ...o })] });
  it("akceptuje poprawny", () => expect(L.validateTransportDoc(tdocV2())).toBeNull());
  it("akceptuje pustą listę kursów", () => expect(L.validateTransportDoc({ version: 0, courses: [] })).toBeNull());
  it("akceptuje miejsce ze współrzędnymi", () =>
    expect(L.validateTransportDoc(one({ place: { name: "Kościół", lat: 51.1, lng: 17.0 } }))).toBeNull());
  it.each([
    ["brak courses", { version: 0 }],
    ["wersja -1", { version: -1, courses: [] }],
    ["9 kursów", { version: 0, courses: Array.from({ length: 9 }, (_, i) => course({ id: "c" + i, dir: "there" })) }],
    ["zły kierunek", one({ dir: "x" })],
    ["seats 0", one({ seats: 0 })],
    ["seats 101", one({ seats: 101 })],
    ["seats 2.5", one({ seats: 2.5 })],
    ["godzina kursu 9:00", one({ time: "9:00" })],
    ["miejsce bez nazwy", one({ place: { name: "", lat: null, lng: null } })],
    ["miejsce sam lat", one({ place: { name: "X", lat: 51, lng: null } })],
    ["21 przystanków", one({ stops: Array.from({ length: 21 }, (_, i) => st("s" + i, "P" + i)) })],
    ["id przystanku = id kursu", one({ stops: [st("c1", "A")] })],
    ["ta sama nazwa w kursie", one({ stops: [st("s1", "Rynek"), st("s2", "rynek")] })],
    ["czas przystanku 24:00", one({ stops: [st("s1", "A", "24:00")] })],
    ["przystanek: sam lat", one({ stops: [{ ...st("s1", "A"), lat: 51 }] })],
  ])("odrzuca: %s", (_, d) => expect(typeof L.validateTransportDoc(d)).toBe("string"));
  it("odrzuca powtórzone id przystanku w dwóch kursach", () => {
    const d = tdocV2();
    d.courses[1].stops[0].id = "w";
    expect(typeof L.validateTransportDoc(d)).toBe("string");
  });
  it("ta sama nazwa w dwóch kursach jest w porządku", () => expect(L.validateTransportDoc(tdocV2())).toBeNull());
});

describe("busLabel i resolveBus", () => {
  const d = tdocV2();
  it("etykiety", () => {
    expect(L.busLabel(d.courses[0], d.courses[0].stops[0])).toBe("14:00 · Wrocław, Dworzec");
    expect(L.busLabel(d.courses[1], d.courses[1].stops[0])).toBe("Kurs 01:00 · Kąty");
    expect(L.busLabel(d.courses[1], null)).toBe("Kurs 01:00");
    expect(L.busLabel(course({ id: "x", dir: "there" }), null)).toBe("Dojazd");
  });
  it("po id", () => {
    const r = L.resolveBus(busOf({ course: "r1", stop: "rk" }), d, "back");
    expect([r.course.id, r.stop.id, r.lost]).toEqual(["r1", "rk", false]);
  });
  it("stara odpowiedź po nazwie → kurs dojazdu", () => {
    const r = L.resolveBus({ wanted: true, seats: 2, stop: "Kąty" }, d, "there");
    expect([r.course.id, r.stop.id]).toEqual(["d1", "k"]);
  });
  it("usunięty przystanek → lost", () => expect(L.resolveBus(busOf({ stop: "zniknal" }), d, "there").lost).toBe(true));
  it("usunięty kurs, zły kierunek, nieznana nazwa → null", () => {
    expect(L.resolveBus(busOf({ course: "zniknal" }), d, "there")).toBeNull();
    expect(L.resolveBus(busOf({ course: "r1", stop: "rk" }), d, "there")).toBeNull();
    expect(L.resolveBus({ wanted: true, seats: 1, stop: "Nieznany" }, d, "there")).toBeNull();
    expect(L.resolveBus(busOf({ wanted: false }), d, "there")).toBeNull();
  });
});

describe("validateResponse — kursy", () => {
  const d = tdocV2();
  const r = (o: Record<string, unknown> = {}) => ({ ...okResp(), bus: busOf({}), ...o });
  it("poprawny dojazd i powrót", () =>
    expect(L.validateResponse(r({ busBack: busOf({ course: "r1", stop: "rk" }) }), inv, d)).toBeNull());
  it("dojazd bez przystanku", () => expect(L.validateResponse(r({ bus: busOf({ stop: null }) }), inv, d)).toBeNull());
  it("dojazd bez kursu → lista", () =>
    expect(L.validateResponse(r({ bus: busOf({ course: null }) }), inv, d)).toBe("Wybierz przystanek z listy"));
  it("przystanek z innego kursu", () =>
    expect(L.validateResponse(r({ bus: busOf({ stop: "rk" }) }), inv, d)).toBe("Wybierz przystanek z listy"));
  it("stara odpowiedź po nazwie przy zapisanym transporcie", () =>
    expect(L.validateResponse(r({ bus: { wanted: true, seats: 2, stop: "Kąty" } }), inv, d)).toBe("Wybierz przystanek z listy"));
  it("powrót na kursie dojazdu", () =>
    expect(L.validateResponse(r({ busBack: busOf({ course: "d1", stop: "w" }) }), inv, d)).toBe("Wybierz przystanek z listy"));
  it("powrót bez transportu", () =>
    expect(L.validateResponse(r({ bus: { wanted: true, seats: 2, stop: "Wrocław" }, busBack: busOf({ course: "r1", stop: "rk" }) }), inv, null))
      .toBe("Wybierz przystanek z listy"));
  it("powrót: za dużo miejsc", () =>
    expect(L.validateResponse(r({ busBack: busOf({ course: "r1", stop: "rk", seats: 4 }) }), inv, d)).toBe("Nieprawidłowa liczba miejsc"));
  it("powrót bez autobusu w zaproszeniu", () =>
    expect(L.validateResponse(r({ bus: null, busBack: busOf({ course: "r1", stop: "rk" }) }), { ...inv, bus: false }, d))
      .toBe("To zaproszenie nie obejmuje autobusu"));
  it("nie wraca — bez kursu", () =>
    expect(L.validateResponse(r({ busBack: { wanted: false, seats: 0, course: null, stop: null } }), inv, d)).toBeNull());
  it("bez transportu: nazwa z configu jak dawniej", () =>
    expect(L.validateResponse(r({ bus: { wanted: true, seats: 2, stop: "Cokolwiek" } }), inv, null)).toBeNull());
  it("stary dokument po normalizacji: przystanek po id", () => {
    const old = L.normalizeTransportDoc({ version: 1, stops: [st("a", "A")] });
    expect(L.validateResponse(r({ bus: busOf({ course: "dojazd", stop: "a" }) }), inv, old)).toBeNull();
    expect(L.validateResponse(r({ bus: { wanted: true, seats: 2, stop: "B" } }), inv, old)).toBe("Wybierz przystanek z listy");
  });
});

describe("courseLoad i seatProblem", () => {
  const d = tdocV2();
  const other = (resp: Record<string, unknown>) => ({ code: "OTHER22", envelopeName: "Nowak", response: resp });
  const me = (resp: Record<string, unknown> | null) => ({ code: "ABC2345", envelopeName: "Kowalscy", response: resp });
  const backOf = (seats: number) => busOf({ course: "r1", stop: "rk", seats });
  it("zajętość: oba kierunki, stara odpowiedź po nazwie, bez wyjątku", () => {
    const load = L.courseLoad(d, [other({ bus: { wanted: true, seats: 3, stop: "Kąty" }, busBack: backOf(3) }), me({ bus: busOf({}) })], "ABC2345");
    expect(load.d1).toBe(3);
    expect(load.r1).toBe(3);
  });
  it("pełny kurs odrzuca", () =>
    expect(L.seatProblem(d, [other({ busBack: backOf(3) }), me(null)], "ABC2345", { ...okResp(), busBack: backOf(2) }))
      .toBe("Brak wolnych miejsc w tym kursie — wybierz inny"));
  it("mieści się", () =>
    expect(L.seatProblem(d, [other({ busBack: backOf(2) }), me(null)], "ABC2345", { ...okResp(), busBack: backOf(2) })).toBeNull());
  it("przepełniony przez panel, gość bez zmian miejsc → przechodzi", () =>
    expect(L.seatProblem(d, [other({ busBack: backOf(4) }), me({ busBack: backOf(2) })], "ABC2345", { ...okResp(), busBack: backOf(2) })).toBeNull());
  it("przepełniony, gość dokłada miejsce → odrzuca", () =>
    expect(typeof L.seatProblem(d, [other({ busBack: backOf(4) }), me({ busBack: backOf(1) })], "ABC2345", { ...okResp(), busBack: backOf(2) }))
      .toBe("string"));
  it("kurs bez limitu i brak transportu → null", () => {
    expect(L.seatProblem(d, [other({ bus: busOf({ seats: 50 }) })], "ABC2345", okResp())).toBeNull();
    expect(L.seatProblem(null, [], "ABC2345", okResp())).toBeNull();
  });
});

describe("normalizeResponse i responseToRow — kursy", () => {
  const d = tdocV2();
  const r = { ...okResp(), bus: busOf({}), busBack: busOf({ course: "r1", stop: "rk", evil: 1 }) };
  it("etykiety i czyste pola", () => {
    const n = L.normalizeResponse(r, inv, d);
    expect(n.bus).toEqual({ wanted: true, seats: 2, course: "d1", stop: "w", label: "14:00 · Wrocław, Dworzec" });
    expect(n.busBack).toEqual({ wanted: true, seats: 2, course: "r1", stop: "rk", label: "Kurs 01:00 · Kąty" });
  });
  it("bez obecnych gości powrót znika", () => {
    const none = { ...r, attendance: { p1: false, p2: false, p3: false } };
    expect(L.normalizeResponse(none, inv, d).busBack).toEqual({ wanted: false, seats: 0, course: null, stop: null });
  });
  it("bez transportu: kształt jak dawniej, bez busBack", () => {
    const n = L.normalizeResponse(okResp(), inv, null);
    expect(n.bus).toEqual({ wanted: true, seats: 2, stop: "Wrocław" });
    expect("busBack" in n).toBe(false);
  });
  it("wiersz: Przystanek = etykieta, 3 kolumny powrotu na końcu", () => {
    const row = L.responseToRow("ABC2345", L.normalizeResponse(r, inv, d), inv, new Date());
    expect(row[8]).toBe("14:00 · Wrocław, Dworzec");
    expect(row.slice(17)).toEqual(["TAK", 2, "Kurs 01:00 · Kąty"]);
    expect(L.responseToRow("ABC2345", okResp(), inv, new Date()).slice(17)).toEqual(["", "", ""]);
    expect(L.responseToRow("ABC2345", { ...okResp(), busBack: { wanted: false, seats: 0, course: null, stop: null } }, inv, new Date()).slice(17))
      .toEqual(["NIE", "", ""]);
  });
});

describe("applyBusMove", () => {
  const d = tdocV2();
  const resp = () => ({ ...okResp(), bus: busOf({ label: "14:00 · Wrocław, Dworzec" }) });
  it("przenosi dojazd", () => {
    const out = L.applyBusMove(resp(), d, "there", "d1", "k").response;
    expect(out.bus).toEqual({ wanted: true, seats: 2, course: "d1", stop: "k", label: "14:40 · Kąty" });
    expect(out.movedBy).toBe("panel");
    expect(out.notes).toBe("Do zobaczenia");
  });
  it("przypisuje powrót z miejscami z dojazdu", () =>
    expect(L.applyBusMove(resp(), d, "back", "r2", "rw2").response.busBack)
      .toEqual({ wanted: true, seats: 2, course: "r2", stop: "rw2", label: "Kurs 04:00 · Wrocław" }));
  it("nie zmienia wejścia", () => {
    const x = resp();
    L.applyBusMove(x, d, "there", "d1", "k");
    expect(x.bus.stop).toBe("w");
  });
  it.each([
    ["zły kierunek", resp(), "back", "d1", "w"],
    ["przystanek innego kursu", resp(), "there", "d1", "rk"],
    ["nieznany kurs", resp(), "there", "zz", null],
    ["bez autobusu", { ...okResp(), bus: { wanted: false, seats: 0, stop: null } }, "there", "d1", "k"],
    ["brak odpowiedzi", null, "there", "d1", "k"],
  ])("błąd: %s", (_, r, dir, c, s) => expect(typeof L.applyBusMove(r, d, dir, c, s).error).toBe("string"));
});

describe("driverManifest — kursy", () => {
  const d = tdocV2();
  const inv2 = (name: string, resp: Record<string, unknown> | null) => ({ code: name, envelopeName: name, response: resp });
  it("sekcje w kolejności dokumentu, stara odpowiedź po nazwie, usunięty przystanek, spoza transportu", () => {
    const out = JSON.parse(JSON.stringify(L.driverManifest(d, [
      inv2("Kowalscy", { bus: { wanted: true, seats: 2, stop: "Kąty" }, busBack: busOf({ course: "r1", stop: "rk" }) }),
      inv2("Nowak", { bus: busOf({ seats: 1, stop: "zniknal", label: "13:00 · Stary" }), busBack: busOf({ course: "r2", stop: "rw2", seats: 1 }) }),
      inv2("Lis", { bus: busOf({ seats: 3, stop: null }) }),
      inv2("Wilk", { bus: busOf({ course: "usuniety", seats: 1, label: "Dojazd · Las" }) }),
      inv2("Nie jedzie", { bus: { wanted: false, seats: 0, stop: null } }),
      inv2("Brak", null),
    ])));
    expect(out.map((s: any) => s.course && s.course.id)).toEqual(["d1", "r1", "r2", null]);
    const d1 = out[0].entries;
    expect(d1.map((e: any) => [e.kind, e.name, e.seats])).toEqual([
      ["stop", "Wrocław, Dworzec", 0], ["stop", "Kąty", 2], ["unknown", "13:00 · Stary", 1], ["none", null, 3],
    ]);
    expect(d1[1].who).toEqual([{ name: "Kowalscy", seats: 2 }]);
    expect(out[0].course).toEqual({ id: "d1", dir: "there", time: "13:30", seats: null, place: null });
    expect(out[1].entries.map((e: any) => e.seats)).toEqual([2, 0]);
    expect(out[3].entries.map((e: any) => [e.kind, e.name, e.seats])).toEqual([["unknown", "Dojazd · Las", 1]]);
  });
  it("bez transportu: tylko sekcja spoza listy (gdy ktoś jedzie)", () => {
    expect(L.driverManifest(null, [])).toEqual([]);
    const out = L.driverManifest(null, [inv2("A", { bus: { wanted: true, seats: 2, stop: "Wrocław" } })]);
    expect(out.length).toBe(1);
    expect(out[0].course).toBeNull();
    expect(out[0].entries[0].name).toBe("Wrocław");
  });
});
