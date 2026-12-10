/**
 * Logic.js — czysta logika (bez usług Google), testowana w Vitest.
 * W Apps Script to zwykłe funkcje globalne; stopka module.exports działa tylko w testach.
 */

var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var CODE_LENGTH = 7;
var MAX_PEOPLE = 8;
var RATE_LIMIT_MAX = 20;
var RATE_LIMIT_WINDOW_SEC = 600;
var PHOTO_RATE_LIMIT_MAX = 60; // kod osobisty: wysyłek i odczytów listy na okno
var EVENT_UPLOAD_RATE_MAX = 300; // wspólny kod wydarzenia (cała sala): wysyłek na okno
var EVENT_LIST_RATE_MAX = 2000; // kod wydarzenia: odczyty listy (odpowiedź i tak z cache)
var PHOTO_LIST_CACHE_SEC = 30;
var PHOTO_LIST_CHUNK_CHARS = 90 * 1024; // limit jednej wartości CacheService to 100 KB — lista idzie w częściach
var PHOTO_LIST_MAX_CHUNKS = 40; // ~3,5 MB listy (kilkadziesiąt tysięcy zdjęć); więcej = bez cache, z arkusza
var PHOTO_UPLOAD_KEY_SEC = 3600; // jak długo ponowiona wysyłka (ten sam uploadId) dostaje to samo zdjęcie
var PHOTO_HEADERS = ["Czas", "ID", "Autor", "Kod", "Usunięte"];
var MAX_PHOTO_BASE64 = 4 * 1024 * 1024;
var MAX_PHOTO_AUTHOR = 40;
var MAX_NOTES = 2000;
var MAX_NAME = 100;

function parseFlag(v) {
  if (v === true) return true;
  if (typeof v === "number") return v === 1;
  if (typeof v !== "string") return false;
  var s = v.trim().toLowerCase();
  return s === "tak" || s === "x" || s === "1" || s === "true";
}

/** length domyślnie CODE_LENGTH (kody zaproszeń); klucz DJ-a ma 12 znaków. */
function generateCode(existing, rand, length) {
  var len = length || CODE_LENGTH;
  for (var attempt = 0; attempt < 1000; attempt++) {
    var code = "";
    for (var i = 0; i < len; i++) {
      code += CODE_ALPHABET.charAt(Math.floor(rand() * CODE_ALPHABET.length) % CODE_ALPHABET.length);
    }
    if (!existing.has(code)) return code;
  }
  throw new Error("Nie udało się wygenerować unikalnego kodu");
}

function rowToInvitation(row, latestResponse) {
  var people = [];
  for (var n = 1; n <= MAX_PEOPLE; n++) {
    var name = String(row["Osoba " + n] == null ? "" : row["Osoba " + n]).trim();
    if (name) people.push({ id: "p" + n, name: name });
  }
  return {
    code: String(row["Kod"] == null ? "" : row["Kod"]).trim(),
    envelopeName: String(row["Na kopercie"] == null ? "" : row["Na kopercie"]).trim(),
    people: people,
    plusOne: parseFlag(row["+1"]),
    bus: parseFlag(row["Autobus"]),
    lodging: parseFlag(row["Nocleg"]),
    afterParty: parseFlag(row["Poprawiny"]),
    response: latestResponse || null,
  };
}

/** Chroni przed wstrzyknięciem formuły (=, +, -, @) z tekstu gościa. */
function safeCell(v) {
  var s = String(v == null ? "" : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function responseToRow(code, r, inv, now) {
  var present = [];
  var absent = [];
  inv.people.forEach(function (p) {
    (r.attendance[p.id] ? present : absent).push(p.name);
  });
  var bus = r.bus && r.bus.wanted ? r.bus : null;
  var lodging = r.lodging && r.lodging.wanted ? r.lodging : null;
  var afterParty = r.afterParty && r.afterParty.wanted ? r.afterParty : null;
  var back = r.busBack || null;
  // Poprawiny dopisane ZA „JSON” — COL_CURRENT / COL_JSON w Code.js się nie przesuwają
  return [
    now.toISOString(),
    code,
    inv.envelopeName,
    safeCell(present.join(", ")),
    safeCell(absent.join(", ")),
    safeCell(r.companion),
    bus ? "TAK" : "NIE",
    bus ? bus.seats : "",
    bus ? safeCell(bus.label || bus.stop) : "",
    lodging ? "TAK" : "NIE",
    lodging ? lodging.persons : "",
    lodging ? safeCell(lodging.notes) : "",
    safeCell(r.notes),
    "TAK",
    JSON.stringify(r),
    afterParty ? "TAK" : "NIE",
    afterParty ? afterParty.persons : "",
    // Powrót też ZA „JSON”: puste = gość nie odpowiadał o powrót (odpowiedź sprzed kursów)
    back ? (back.wanted ? "TAK" : "NIE") : "",
    back && back.wanted ? back.seats : "",
    back && back.wanted ? safeCell(back.label || "") : "",
  ];
}

function isInt(n, min, max) {
  return typeof n === "number" && isFinite(n) && Math.floor(n) === n && n >= min && n <= max;
}

/** Zwraca komunikat błędu albo null, gdy odpowiedź jest poprawna. */
function validateResponse(r, inv, doc) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "Nieprawidłowa odpowiedź";
  var att = r.attendance;
  if (!att || typeof att !== "object" || Array.isArray(att)) return "Brak listy obecności";
  var known = {};
  inv.people.forEach(function (p) {
    known[p.id] = true;
  });
  var ids = Object.keys(att);
  for (var i = 0; i < ids.length; i++) {
    if (!known[ids[i]]) return "Nieznana osoba: " + ids[i];
    if (typeof att[ids[i]] !== "boolean") return "Obecność musi być tak/nie";
  }
  for (var j = 0; j < inv.people.length; j++) {
    if (typeof att[inv.people[j].id] !== "boolean") return "Brak odpowiedzi dla: " + inv.people[j].name;
  }
  var maxGuests = inv.people.length + (inv.plusOne ? 1 : 0);
  var anyPresent = inv.people.some(function (p) {
    return att[p.id] === true;
  });

  if (r.companion != null) {
    if (typeof r.companion !== "string") return "Nieprawidłowa osoba towarzysząca";
    if (r.companion.trim() !== "") {
      if (!inv.plusOne) return "To zaproszenie nie obejmuje osoby towarzyszącej";
      if (r.companion.length > MAX_NAME) return "Za długie imię osoby towarzyszącej";
    }
  }

  if (r.bus != null) {
    if (typeof r.bus !== "object" || typeof r.bus.wanted !== "boolean") return "Nieprawidłowy autobus";
    if (r.bus.wanted) {
      if (!inv.bus) return "To zaproszenie nie obejmuje autobusu";
      if (!anyPresent) return "Autobus bez obecnych gości";
      if (!isInt(r.bus.seats, 1, maxGuests)) return "Nieprawidłowa liczba miejsc";
      var busErr = busChoiceProblem_(r.bus, doc, "there");
      if (busErr) return busErr;
    }
  }

  if (r.busBack != null) {
    if (typeof r.busBack !== "object" || typeof r.busBack.wanted !== "boolean") return "Nieprawidłowy powrót";
    if (r.busBack.wanted) {
      if (!inv.bus) return "To zaproszenie nie obejmuje autobusu";
      if (!anyPresent) return "Autobus bez obecnych gości";
      if (!isInt(r.busBack.seats, 1, maxGuests)) return "Nieprawidłowa liczba miejsc";
      var backErr = busChoiceProblem_(r.busBack, doc, "back");
      if (backErr) return backErr;
    }
  }

  if (r.lodging != null) {
    if (typeof r.lodging !== "object" || typeof r.lodging.wanted !== "boolean") return "Nieprawidłowy nocleg";
    if (r.lodging.wanted) {
      if (!inv.lodging) return "To zaproszenie nie obejmuje noclegu";
      if (!anyPresent) return "Nocleg bez obecnych gości";
      if (!isInt(r.lodging.persons, 1, maxGuests)) return "Nieprawidłowa liczba osób na nocleg";
      if (r.lodging.notes != null && (typeof r.lodging.notes !== "string" || r.lodging.notes.length > MAX_NOTES)) {
        return "Nieprawidłowe uwagi do noclegu";
      }
    }
  }

  // poprawiny niezależne od wesela; who = odpowiedź każdej osoby ("+1" tylko z imieniem osoby towarzyszącej)
  if (r.afterParty != null) {
    var ap = r.afterParty;
    if (typeof ap !== "object" || typeof ap.wanted !== "boolean") return "Nieprawidłowe poprawiny";
    if (ap.wanted && !inv.afterParty) return "To zaproszenie nie obejmuje poprawin";
    var withCompanion = inv.plusOne && typeof r.companion === "string" && r.companion.trim() !== "" ? 1 : 0;
    if (ap.who != null) {
      if (typeof ap.who !== "object" || Array.isArray(ap.who)) return "Nieprawidłowe poprawiny";
      var keys = Object.keys(ap.who);
      var yes = 0;
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        var isPerson = inv.people.some(function (p) {
          return p.id === key;
        });
        if (!isPerson && !(key === "+1" && withCompanion)) return "Nieznana osoba na poprawinach: " + key;
        if (typeof ap.who[key] !== "boolean") return "Poprawiny muszą być tak/nie";
        if (ap.who[key]) yes++;
      }
      if (ap.persons !== yes || ap.wanted !== (yes > 0)) return "Nieprawidłowa liczba osób na poprawiny";
    } else if (ap.wanted && !isInt(ap.persons, 1, inv.people.length + withCompanion)) {
      return "Nieprawidłowa liczba osób na poprawiny";
    }
  }

  if (r.notes != null && (typeof r.notes !== "string" || r.notes.length > MAX_NOTES)) {
    return "Nieprawidłowe uwagi";
  }
  return null;
}

/** count = liczba żądań tego kodu w ostatnich 10 minutach (przed bieżącym). */
function rateLimitOk(count) {
  return count < RATE_LIMIT_MAX;
}

/** Klucz licznika w stałym oknie: po windowSec kubełek po prostu wygasa (bez przesuwania TTL). */
function rateBucketKey(prefix, code, nowMs, windowSec) {
  return prefix + code + "_" + Math.floor(nowMs / (windowSec * 1000));
}

/** Limit zdjęć (kind: "upload" | "list"); kod wydarzenia ma wyższy, bo używa go cała sala. */
function photoRateLimitOk(count, kind, isEvent) {
  var max = PHOTO_RATE_LIMIT_MAX;
  if (isEvent) max = kind === "list" ? EVENT_LIST_RATE_MAX : EVENT_UPLOAD_RATE_MAX;
  return count < max;
}

/** Ta sama normalizacja co na froncie (src/entry/mode.ts): trim + wielkie litery. */
function normalizeEventCode(c) {
  return String(c == null ? "" : c).trim().toUpperCase();
}

/** Zdjęcia: kod istniejącego zaproszenia LUB kod wydarzenia (niepusty). */
function photoAccessOk(code, eventCode, invitationExists) {
  var c = normalizeEventCode(code);
  if (!c) return false;
  if (invitationExists) return true;
  var e = normalizeEventCode(eventCode);
  return e !== "" && c === e;
}

/** <RRRRMMDD-GGMMSS UTC>_<autor>.jpg ; autor tylko [\p{L}0-9 _-], max 40 znaków. */
function photoFileName(now, author) {
  var stamp = now.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  var a = String(author == null ? "" : author)
    .replace(/[^\p{L}0-9 _-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PHOTO_AUTHOR)
    .trim();
  return stamp + "_" + (a || "gosc") + ".jpg";
}

/**
 * Wiersze zakładki „Zdjęcia” (bez nagłówka: Czas | ID | Autor | Kod | Usunięte) -> lista dla gości:
 * [{ id, author, createdAt }] od najnowszych; pomija wiersze bez ID i z czymkolwiek w kolumnie „Usunięte”.
 * Adresy miniatur strona składa sama z ID (krótsza lista = więcej zdjęć w jednej części cache).
 */
function photoListFromRows(rows) {
  var items = [];
  rows.forEach(function (r) {
    var id = String(r[1] == null ? "" : r[1]).trim();
    if (!id || String(r[4] == null ? "" : r[4]).trim() !== "") return;
    var t = r[0] instanceof Date ? r[0] : new Date(String(r[0]));
    var ms = isNaN(t.getTime()) ? 0 : t.getTime();
    items.push({ ms: ms, p: { id: id, author: String(r[2] == null ? "" : r[2]), createdAt: new Date(ms).toISOString() } });
  });
  items.sort(function (a, b) {
    return b.ms - a.ms;
  });
  return items.map(function (x) {
    return x.p;
  });
}

/** Dzieli tekst na części po najwyżej `size` znaków (pusty tekst = jedna pusta część). */
function splitChunks(s, size) {
  var out = [];
  for (var i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  return out.length ? out : [""];
}

/** JSON tylko ze znaków ASCII (polskie litery jako \uXXXX): długość w znakach = rozmiar w bajtach (limit cache 100 KB). */
function asciiJson(value) {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, function (c) {
    return "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4);
  });
}

/** Klucz ponowienia wysyłki zdjęcia (losowy z przeglądarki): 8–64 znaki A–Z, a–z, 0–9, „_”, „-”. */
function validUploadId(id) {
  return typeof id === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(id);
}

/** Czysta, znormalizowana kopia odpowiedzi (tylko znane pola; bez gości = brak dodatków). */
function normalizeResponse(r, inv, doc) {
  var anyPresent = inv.people.some(function (p) {
    return r.attendance[p.id] === true;
  });
  var attendance = {};
  inv.people.forEach(function (p) {
    attendance[p.id] = r.attendance[p.id] === true;
  });
  var companion = anyPresent && inv.plusOne && r.companion && String(r.companion).trim() ? String(r.companion).trim() : null;
  var hasCourses = !!doc && Array.isArray(doc.courses);
  function busChoice(b, dir) {
    if (!(b.wanted && anyPresent)) return hasCourses ? { wanted: false, seats: 0, course: null, stop: null } : { wanted: false, seats: 0, stop: null };
    var stop = b.stop ? String(b.stop) : null;
    if (!hasCourses) return { wanted: true, seats: b.seats, stop: stop };
    var out = { wanted: true, seats: b.seats, course: b.course ? String(b.course) : null, stop: stop };
    var res = resolveBus(out, doc, dir);
    if (res) out.label = busLabel(res.course, res.stop);
    return out;
  }
  var bus = r.bus ? busChoice(r.bus, "there") : null;
  var lodging = null;
  if (r.lodging) {
    lodging = r.lodging.wanted && anyPresent
      ? { wanted: true, persons: r.lodging.persons, notes: r.lodging.notes ? String(r.lodging.notes) : "" }
      : { wanted: false, persons: 0, notes: "" };
  }
  var afterParty = null;
  if (r.afterParty && r.afterParty.who) {
    var who = {};
    var yes = 0;
    var ids = inv.people.map(function (p) {
      return p.id;
    });
    if (companion) ids.push("+1");
    ids.forEach(function (id) {
      if (typeof r.afterParty.who[id] !== "boolean") return;
      who[id] = r.afterParty.who[id];
      if (who[id]) yes++;
    });
    afterParty = { wanted: yes > 0, persons: yes, who: who };
  } else if (r.afterParty) {
    // stara postać (bez who) — sama liczba osób
    afterParty = r.afterParty.wanted ? { wanted: true, persons: r.afterParty.persons } : { wanted: false, persons: 0 };
  }
  var out = {
    attendance: attendance,
    companion: companion,
    bus: bus,
    lodging: lodging,
    afterParty: afterParty,
    notes: r.notes ? String(r.notes) : "",
  };
  if (r.busBack != null) out.busBack = inv.bus ? busChoice(r.busBack, "back") : null;
  return out;
}

/** Data w strefie Europe/Warsaw jako YYYY-MM-DD. */
function warsawDate(now) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** deadline = "YYYY-MM-DD" włącznie do 23:59 czasu warszawskiego; pusty = brak terminu. */
function deadlinePassed(deadline, now, formatWarsawDate) {
  var d = String(deadline || "").trim();
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  var today = (formatWarsawDate || warsawDate)(now);
  return today > d;
}

// ---- Panel administratora ----

var MIN_ADMIN_PASSWORD = 12;
var ADMIN_TOKEN_TTL_MS = 14 * 24 * 3600 * 1000;
var ADMIN_HASH_ITERATIONS = 2000;
var ADMIN_LOGIN_MAX_FAILS = 5;
var ADMIN_LOGIN_WINDOW_SEC = 900;
var COL_DELETED = "Usunięte";
var MAX_ADMIN_PASSWORD = 200;

/**
 * Wspólna reguła hasła panelu (Setup.setAdminPassword i logowanie): min. 12, max. 200 znaków, nie same białe znaki.
 * Hasło NIE jest przycinane (trim) nigdzie — dokładnie to, co wpisano, jest haszowane.
 * Zwraca polski komunikat albo null.
 */
function validateAdminPassword(pw) {
  if (typeof pw !== "string") return "Hasło musi być tekstem";
  if (pw.trim() === "") return "Hasło nie może składać się z samych spacji";
  if (pw.length < MIN_ADMIN_PASSWORD) return "Hasło jest za krótkie (min. " + MIN_ADMIN_PASSWORD + " znaków)";
  if (pw.length > MAX_ADMIN_PASSWORD) return "Hasło jest za długie (max. " + MAX_ADMIN_PASSWORD + " znaków)";
  return null;
}

/** Iterowany, solony SHA-256: h = sha256Hex(h + salt + password). sha256Hex wstrzyknięte (Utilities / node:crypto). */
function hashPassword(password, salt, sha256Hex) {
  var h = "";
  for (var i = 0; i < ADMIN_HASH_ITERATIONS; i++) h = sha256Hex(h + String(salt) + String(password));
  return h;
}

/** Porównanie w stałym czasie (długość nie jest tajna). */
function safeEqual(a, b) {
  a = String(a == null ? "" : a);
  b = String(b == null ? "" : b);
  var diff = a.length ^ b.length;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function makeToken(expiresAt, secret, hmacHex) {
  return String(expiresAt) + "." + hmacHex(String(expiresAt), secret);
}

function verifyToken(token, now, secret, hmacHex) {
  if (typeof token !== "string" || !secret) return false;
  var m = /^(\d{1,15})\.([0-9a-f]{64})$/.exec(token);
  if (!m) return false;
  var good = safeEqual(m[2], hmacHex(m[1], secret));
  return good && Number(m[1]) > now;
}

/** failedCount = nieudane logowania w oknie (przed bieżącą próbą). */
function loginAllowed(failedCount) {
  return failedCount < ADMIN_LOGIN_MAX_FAILS;
}

/** Zwraca polski komunikat błędu albo null. */
function validateInvitationInput(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return "Nieprawidłowe zaproszenie";
  if (x.code != null && typeof x.code !== "string") return "Nieprawidłowy kod";
  if (typeof x.envelopeName !== "string" || x.envelopeName.trim() === "") return "Podaj nazwę na kopercie";
  if (x.envelopeName.length > MAX_NAME) return "Za długa nazwa na kopercie";
  if (!Array.isArray(x.slots) || x.slots.length !== MAX_PEOPLE) return "Zaproszenie musi mieć " + MAX_PEOPLE + " pól osób";
  var any = false;
  for (var i = 0; i < x.slots.length; i++) {
    if (typeof x.slots[i] !== "string") return "Nieprawidłowe imię osoby " + (i + 1);
    if (x.slots[i].length > MAX_NAME) return "Za długie imię osoby " + (i + 1);
    if (x.slots[i].trim() !== "") any = true;
  }
  if (!any) return "Dodaj co najmniej jedną osobę";
  if (typeof x.plusOne !== "boolean" || typeof x.bus !== "boolean" || typeof x.lodging !== "boolean") {
    return "Osoba towarzysząca, autobus i nocleg muszą być tak/nie";
  }
  if (x.afterParty != null && typeof x.afterParty !== "boolean") return "Poprawiny muszą być tak/nie";
  if (x.notes != null && (typeof x.notes !== "string" || x.notes.length > MAX_NOTES)) return "Nieprawidłowe notatki";
  return null;
}

/** Mapa nagłówek -> wartość komórki, tylko kolumny panelu (bez Kod, Link, Usunięte). Osoba n = slots[n-1] (sloty nie przesuwają się). */
function adminCells(input) {
  var cells = { "Na kopercie": safeCell(String(input.envelopeName).trim()) };
  for (var n = 1; n <= MAX_PEOPLE; n++) cells["Osoba " + n] = safeCell(String(input.slots[n - 1] || "").trim());
  cells["+1"] = input.plusOne ? "TAK" : "NIE";
  cells["Autobus"] = input.bus ? "TAK" : "NIE";
  cells["Nocleg"] = input.lodging ? "TAK" : "NIE";
  cells["Poprawiny"] = input.afterParty ? "TAK" : "NIE";
  cells["Notatki"] = safeCell(input.notes);
  return cells;
}

function isDeletedRow(row) {
  var v = row[COL_DELETED];
  return v != null && String(v).trim() !== "";
}

function rowToAdminInvitation(row, latest) {
  var slots = [];
  for (var n = 1; n <= MAX_PEOPLE; n++) slots.push(String(row["Osoba " + n] == null ? "" : row["Osoba " + n]).trim());
  return {
    code: String(row["Kod"] == null ? "" : row["Kod"]).trim(),
    envelopeName: String(row["Na kopercie"] == null ? "" : row["Na kopercie"]).trim(),
    slots: slots,
    plusOne: parseFlag(row["+1"]),
    bus: parseFlag(row["Autobus"]),
    lodging: parseFlag(row["Nocleg"]),
    afterParty: parseFlag(row["Poprawiny"]),
    notes: String(row["Notatki"] == null ? "" : row["Notatki"]),
    response: latest ? latest.response : null,
    respondedAt: latest ? latest.submittedAt : null,
  };
}

/** Formuła kolumny Link (wspólna dla menu arkusza i panelu). */
function linkFormula(siteUrl, codeColLetter, rowNo) {
  return '="' + siteUrl + '/?z="&' + codeColLetter + rowNo;
}

function columnLetter(index1) {
  var s = "";
  for (var n = index1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// ---- Etapy strony: dzień wesela, piosenki, plan sali ----

var MAX_SONG = 200;
var DJ_KEY_LENGTH = 12;
var HALL_MAX_TABLES = 100;
var HALL_MAX_SEATS = 30;
var HALL_TABLE_ID_MAX = 40;
var HALL_LABEL_MAX = 20;
var HALL_MAX_MARKERS = 30;
var HALL_MARKER_KINDS = { main: true, side: true, dj: true, bar: true, other: true };
var SONG_HEADERS = ["Czas", "Kod", "Od kogo", "Utwór", "Zagrane", "Id"];

/** weddingDate = Script Property WEDDING_DATE (RRRR-MM-DD); zły format lub brak = nigdy. */
function isWeddingDay(weddingDate, todayIso) {
  var d = String(weddingDate == null ? "" : weddingDate).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d === todayIso;
}

/** Link do Spotify Jam: przycięty link, null = pusty (usuń), false = niedozwolony adres. */
function validJamUrl(s) {
  if (s == null) return null;
  if (typeof s !== "string") return false;
  var u = s.trim();
  if (!u) return null;
  return u.length <= 500 && /^https:\/\/(open\.spotify\.com|spotify\.link)(\/[^\s"'<>\\]*)?$/.test(u) ? u : false;
}

/** Prośba o piosenkę: komunikat błędu albo null. */
function validateSong(s) {
  if (!s || typeof s !== "object") return "Nieprawidłowa prośba";
  if (typeof s.song !== "string" || s.song.trim() === "") return "Wpisz utwór i wykonawcę";
  if (s.song.trim().length > MAX_SONG) return "Za długi utwór (max. " + MAX_SONG + " znaków)";
  if (s.from != null && (typeof s.from !== "string" || s.from.trim().length > MAX_NAME)) return "Za długi podpis";
  return null;
}

function isNum(n, min, max) {
  return typeof n === "number" && isFinite(n) && n >= min && n <= max;
}

function isObj(o) {
  return !!o && typeof o === "object" && !Array.isArray(o);
}

/** Plan sali z panelu { hall, assignments, version }: komunikat błędu albo null. */
function validateHallDoc(doc) {
  if (!isObj(doc) || !isObj(doc.hall)) return "Nieprawidłowy plan sali";
  if (!isInt(doc.version, 0, 1e9)) return "Nieprawidłowa wersja planu";
  var h = doc.hall;
  if (h.imageId !== null && !(typeof h.imageId === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(h.imageId))) {
    return "Nieprawidłowy rzut sali";
  }
  if (!isNum(h.aspect, 0.1, 10)) return "Nieprawidłowe proporcje rzutu";
  if (!Array.isArray(h.tables) || h.tables.length > HALL_MAX_TABLES) return "Najwyżej " + HALL_MAX_TABLES + " stołów";
  var seatsOf = Object.create(null);
  for (var i = 0; i < h.tables.length; i++) {
    var t = h.tables[i];
    if (!isObj(t)) return "Nieprawidłowy stół";
    if (typeof t.id !== "string" || t.id === "" || t.id.length > HALL_TABLE_ID_MAX || t.id in seatsOf) {
      return "Nieprawidłowy lub powtórzony identyfikator stołu";
    }
    if (typeof t.label !== "string" || t.label.length > HALL_LABEL_MAX) return "Nazwa stołu: najwyżej " + HALL_LABEL_MAX + " znaków";
    if (t.shape !== "round" && t.shape !== "rect") return "Nieprawidłowy kształt stołu";
    if (!isNum(t.x, 0, 1) || !isNum(t.y, 0, 1)) return "Stół poza planem";
    if (!isNum(t.size, 0.01, 0.5)) return "Nieprawidłowy rozmiar stołu";
    if (typeof t.rotated !== "boolean") return "Nieprawidłowy obrót stołu";
    if (!isInt(t.seats, 1, HALL_MAX_SEATS)) return "Stół może mieć 1–" + HALL_MAX_SEATS + " krzeseł";
    seatsOf[t.id] = t.seats;
  }
  // znaczniki (wejścia, DJ, bar…): opcjonalne — plany sprzed ich dodania nie mają pola
  if (h.markers !== undefined) {
    if (!Array.isArray(h.markers) || h.markers.length > HALL_MAX_MARKERS) return "Najwyżej " + HALL_MAX_MARKERS + " znaczników";
    var markerIds = Object.create(null);
    for (var k = 0; k < h.markers.length; k++) {
      var m = h.markers[k];
      if (!isObj(m)) return "Nieprawidłowy znacznik";
      if (typeof m.id !== "string" || m.id === "" || m.id.length > HALL_TABLE_ID_MAX || m.id in markerIds) {
        return "Nieprawidłowy lub powtórzony identyfikator znacznika";
      }
      markerIds[m.id] = true;
      if (typeof m.kind !== "string" || !HALL_MARKER_KINDS.hasOwnProperty(m.kind)) return "Nieznany rodzaj znacznika";
      if (typeof m.label !== "string" || m.label.length > HALL_LABEL_MAX) return "Nazwa znacznika: najwyżej " + HALL_LABEL_MAX + " znaków";
      if (m.kind === "other" && !m.label.trim()) return "Znacznik „Inne” musi mieć nazwę";
      if (!isNum(m.x, 0, 1) || !isNum(m.y, 0, 1)) return "Znacznik poza planem";
    }
  }
  if (!isObj(doc.assignments)) return "Nieprawidłowe przypisania";
  var taken = Object.create(null);
  var keys = Object.keys(doc.assignments);
  for (var j = 0; j < keys.length; j++) {
    var a = doc.assignments[keys[j]];
    if (!/^[A-Z0-9]{1,20}:(p[1-8]|\+1)$/.test(keys[j])) return "Nieprawidłowa osoba w planie: " + keys[j];
    if (!isObj(a) || typeof a.table !== "string" || !(a.table in seatsOf) || !isInt(a.seat, 0, seatsOf[a.table] - 1)) {
      return "Krzesło spoza stołu: " + keys[j];
    }
    var chair = a.table + "\n" + a.seat;
    if (taken[chair]) return "Dwie osoby na jednym krześle";
    taken[chair] = true;
  }
  return null;
}

var PLANNER_MAX_ITEMS = 150;
var PLANNER_MAX_PAYMENTS = 10;
var PLANNER_MAX_TASKS = 200;
var PLANNER_MAX_AMOUNT = 1000000000; // grosze = 10 mln zł
var PLANNER_PRICING = { fixed: true, perGuest: true, perAfterParty: true };

function plannerText_(s, max, required) {
  return typeof s === "string" && s.length <= max && (!required || s.trim() !== "");
}

/** null albo "YYYY-MM-DD" z istniejącym dniem. */
function plannerDate_(d) {
  if (d === null) return true;
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  var y = +d.slice(0, 4), m = +d.slice(5, 7), day = +d.slice(8, 10);
  return m >= 1 && m <= 12 && day >= 1 && day <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function plannerId_(id, seen) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,20}$/.test(id) || seen[id]) return false;
  seen[id] = true;
  return true;
}

/** Planer z panelu { budget, items, tasks, version } (kwoty w groszach): komunikat błędu albo null. */
function validatePlannerDoc(doc) {
  if (!isObj(doc)) return "Nieprawidłowy planer";
  if (!isInt(doc.version, 0, 1e9)) return "Nieprawidłowa wersja planera";
  if (doc.budget !== null && !isInt(doc.budget, 0, PLANNER_MAX_AMOUNT)) return "Nieprawidłowy budżet";
  if (!Array.isArray(doc.items) || doc.items.length > PLANNER_MAX_ITEMS) return "Najwyżej " + PLANNER_MAX_ITEMS + " pozycji budżetu";
  if (!Array.isArray(doc.tasks) || doc.tasks.length > PLANNER_MAX_TASKS) return "Najwyżej " + PLANNER_MAX_TASKS + " zadań";
  var ids = Object.create(null);
  for (var i = 0; i < doc.items.length; i++) {
    var it = doc.items[i];
    if (!isObj(it) || !plannerId_(it.id, ids)) return "Nieprawidłowy lub powtórzony identyfikator pozycji";
    if (!plannerText_(it.name, 80, true)) return "Nazwa pozycji: 1–80 znaków";
    if (!plannerText_(it.category, 40)) return "Kategoria: najwyżej 40 znaków";
    if (!plannerText_(it.vendor, 80)) return "Usługodawca: najwyżej 80 znaków";
    if (!plannerText_(it.note, 300)) return "Notatka: najwyżej 300 znaków";
    if (typeof it.pricing !== "string" || !PLANNER_PRICING.hasOwnProperty(it.pricing)) return "Nieznany sposób liczenia kosztu";
    if (!isInt(it.amount, 0, PLANNER_MAX_AMOUNT)) return "Nieprawidłowa kwota: " + it.name;
    if (!Array.isArray(it.payments) || it.payments.length > PLANNER_MAX_PAYMENTS) return "Najwyżej " + PLANNER_MAX_PAYMENTS + " płatności w pozycji";
    for (var j = 0; j < it.payments.length; j++) {
      var p = it.payments[j];
      if (!isObj(p) || !isInt(p.amount, 0, PLANNER_MAX_AMOUNT)) return "Nieprawidłowa kwota płatności: " + it.name;
      if (!plannerDate_(p.due)) return "Nieprawidłowy termin płatności: " + it.name;
      if (typeof p.paid !== "boolean") return "Nieprawidłowy stan płatności: " + it.name;
    }
  }
  var taskIds = Object.create(null);
  for (var k = 0; k < doc.tasks.length; k++) {
    var t = doc.tasks[k];
    if (!isObj(t) || !plannerId_(t.id, taskIds)) return "Nieprawidłowy lub powtórzony identyfikator zadania";
    if (!plannerText_(t.title, 120, true)) return "Zadanie: 1–120 znaków";
    if (!plannerDate_(t.due)) return "Nieprawidłowy termin zadania: " + t.title;
    if (!plannerText_(t.who, 40)) return "Kto: najwyżej 40 znaków";
    if (typeof t.done !== "boolean") return "Nieprawidłowy stan zadania: " + t.title;
  }
  return null;
}

/** Zapis planu tylko na wersję, którą panel wczytał (inaczej ktoś zapisał w międzyczasie). */
function hallVersionOk(stored, incoming) {
  return stored === incoming;
}

/**
 * Osoby do posadzenia: wszystkie z zaproszeń (status z aktualnej odpowiedzi; brak odpowiedzi = pending),
 * osoba towarzysząca `<kod>:+1` tylko z imieniem w aktualnej odpowiedzi.
 * invitations jak z rowToInvitation; latestByCode: kod -> aktualna odpowiedź RSVP.
 */
function seatablePeople(invitations, latestByCode) {
  var out = [];
  invitations.forEach(function (inv) {
    var r = latestByCode[inv.code] || null;
    inv.people.forEach(function (p) {
      var a = r && r.attendance ? r.attendance[p.id] : undefined;
      var status = typeof a !== "boolean" ? "pending" : a ? "yes" : "no";
      out.push({ key: inv.code + ":" + p.id, code: inv.code, name: p.name, status: status });
    });
    var comp = r && inv.plusOne && typeof r.companion === "string" ? r.companion.trim() : "";
    if (comp) out.push({ key: inv.code + ":+1", code: inv.code, name: comp, status: "yes" });
  });
  return out;
}

/**
 * DayInfo dla gościa. Pomija odmowy, osierocone `+1` (nie ma ich w people) i przypisania do usuniętych stołów.
 * Kod osobisty -> mine (tylko jego osoby); kod wydarzenia w dniu wesela -> directory (wszyscy posadzeni).
 */
function buildDay(doc, people, o) {
  var day = { hall: doc ? doc.hall : null, mine: [], directory: null, jamUrl: o.jamUrl || null };
  if (!doc) return day;
  var tables = Object.create(null);
  doc.hall.tables.forEach(function (t) {
    tables[t.id] = t;
  });
  var seated = [];
  people.forEach(function (p) {
    var a = p.status !== "no" && Object.prototype.hasOwnProperty.call(doc.assignments, p.key) ? doc.assignments[p.key] : null;
    var t = a && tables[a.table];
    if (t && a.seat < t.seats) seated.push({ code: p.code, seat: { name: p.name, table: t.id, tableLabel: t.label, seat: a.seat } });
  });
  var pick = function (x) {
    return x.seat;
  };
  if (!o.isEvent) {
    day.mine = seated
      .filter(function (x) {
        return x.code === o.code;
      })
      .map(pick);
  } else if (o.weddingDay) {
    day.directory = seated.map(pick).sort(function (a, b) {
      return a.name.localeCompare(b.name, "pl");
    });
  }
  return day;
}

// ---- Transport: kursy dojazdu i powrotu (z panelu) ----
var TRANSPORT_MAX_STOPS = 20;
var TRANSPORT_MAX_COURSES = 8;
var COURSE_MAX_SEATS = 100;
var STOP_REJECTED = "Wybierz przystanek z listy";
var SEATS_GONE = "Brak wolnych miejsc w tym kursie — wybierz inny";
var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function coordOk_(v, max) {
  return typeof v === "number" && isFinite(v) && v >= -max && v <= max;
}

function placeOk_(p) {
  return (p.lat === null && p.lng === null) || (coordOk_(p.lat, 90) && coordOk_(p.lng, 180));
}

function timeOk_(t) {
  return t === null || (typeof t === "string" && TIME_RE.test(t));
}

/** Stary zapis { version, stops } czytany jako jeden kurs dojazdu; null → null. */
function normalizeTransportDoc(doc) {
  if (!isObj(doc)) return null;
  if (doc.courses !== undefined) return doc;
  if (!Array.isArray(doc.stops)) return { version: doc.version, courses: null };
  return { version: doc.version, courses: [{ id: "dojazd", dir: "there", time: null, seats: null, place: null, stops: doc.stops }] };
}

/** Transport { version, courses: [{ id, dir, time, seats, place, stops: [{ id, name, time, lat, lng }] }] }: komunikat błędu albo null. */
function validateTransportDoc(doc) {
  if (!isObj(doc)) return "Nieprawidłowy transport";
  if (!isInt(doc.version, 0, 1e9)) return "Nieprawidłowa wersja transportu";
  if (!Array.isArray(doc.courses)) return "Nieprawidłowa lista kursów";
  if (doc.courses.length > TRANSPORT_MAX_COURSES) return "Najwyżej " + TRANSPORT_MAX_COURSES + " kursów";
  var ids = Object.create(null);
  for (var c = 0; c < doc.courses.length; c++) {
    var k = doc.courses[c];
    if (!isObj(k) || !plannerId_(k.id, ids)) return "Nieprawidłowy kurs";
    if (k.dir !== "there" && k.dir !== "back") return "Nieprawidłowy kierunek kursu";
    if (!timeOk_(k.time)) return "Nieprawidłowa godzina kursu";
    if (k.seats !== null && !isInt(k.seats, 1, COURSE_MAX_SEATS)) return "Limit miejsc: od 1 do " + COURSE_MAX_SEATS;
    if (k.place !== null) {
      if (!isObj(k.place) || typeof k.place.name !== "string" || !k.place.name || k.place.name !== k.place.name.trim() || k.place.name.length > MAX_NAME) {
        return "Nieprawidłowa nazwa miejsca kursu";
      }
      if (!placeOk_(k.place)) return "Nieprawidłowe miejsce kursu";
    }
    if (!Array.isArray(k.stops) || k.stops.length > TRANSPORT_MAX_STOPS) return "Najwyżej " + TRANSPORT_MAX_STOPS + " przystanków w kursie";
    var names = Object.create(null);
    for (var i = 0; i < k.stops.length; i++) {
      var s = k.stops[i];
      if (!isObj(s) || !plannerId_(s.id, ids)) return "Nieprawidłowy przystanek";
      if (typeof s.name !== "string" || !s.name || s.name !== s.name.trim() || s.name.length > MAX_NAME) return "Nieprawidłowa nazwa przystanku";
      var key = s.name.toLowerCase();
      if (names[key]) return "Dwa przystanki o tej samej nazwie: " + s.name;
      names[key] = true;
      if (!timeOk_(s.time)) return "Nieprawidłowa godzina przystanku";
      if (!placeOk_(s)) return "Nieprawidłowe miejsce przystanku";
    }
  }
  return null;
}

function coursesOf_(doc) {
  return doc && Array.isArray(doc.courses) ? doc.courses : [];
}

function findById_(list, id) {
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}

/** Czytelna nazwa wyboru: „14:00 · Wrocław” (dojazd), „Kurs 01:00 · Kąty” (powrót). */
function busLabel(course, stop) {
  var head = course.dir === "back" ? (course.time ? "Kurs " + course.time : "Powrót") : "Dojazd";
  if (!stop) return course.dir === "there" && course.time ? head + " " + course.time : head;
  if (course.dir === "back") return head + " · " + stop.name;
  return stop.time ? stop.time + " · " + stop.name : stop.name;
}

/**
 * Kurs i przystanek wyboru gościa w kierunku dir: po id; stara odpowiedź (bez course) po nazwie w kursach dojazdu.
 * { course, stop, lost } — lost: przystanku już nie ma w kursie; null — kursu nie ma albo gość nie jedzie.
 */
function resolveBus(b, doc, dir) {
  if (!b || b.wanted !== true) return null;
  var list = coursesOf_(doc).filter(function (c) {
    return c.dir === dir;
  });
  if (b.course != null) {
    var c = findById_(list, b.course);
    if (!c) return null;
    var s = b.stop == null ? null : findById_(c.stops, b.stop);
    return { course: c, stop: s, lost: b.stop != null && !s };
  }
  if (dir !== "there" || !list.length) return null;
  if (b.stop == null) return { course: list[0], stop: null, lost: false };
  for (var i = 0; i < list.length; i++) {
    for (var j = 0; j < list[i].stops.length; j++) {
      if (list[i].stops[j].name === b.stop) return { course: list[i], stop: list[i].stops[j], lost: false };
    }
  }
  return null;
}

var BUS_KEYS_ = [["bus", "there"], ["busBack", "back"]];

/** Zajęte miejsca { courseId: seats } z bieżących odpowiedzi (oba kierunki), bez zaproszenia exceptCode. */
function courseLoad(doc, invitations, exceptCode) {
  var load = Object.create(null);
  coursesOf_(doc).forEach(function (c) {
    load[c.id] = 0;
  });
  invitations.forEach(function (inv) {
    if (inv.code === exceptCode || !inv.response) return;
    BUS_KEYS_.forEach(function (kd) {
      var r = resolveBus(inv.response[kd[0]], doc, kd[1]);
      if (r) load[r.course.id] += inv.response[kd[0]].seats;
    });
  });
  return load;
}

/** Limit miejsc: odrzuca tylko przyrost miejsc na kursie, który się nie mieści (przepełnienie z panelu nie blokuje gościa). */
function seatProblem(doc, invitations, code, r) {
  if (!coursesOf_(doc).length) return null;
  var load = courseLoad(doc, invitations, code);
  var own = null;
  invitations.forEach(function (inv) {
    if (inv.code === code) own = inv.response;
  });
  for (var i = 0; i < BUS_KEYS_.length; i++) {
    var key = BUS_KEYS_[i][0];
    var dir = BUS_KEYS_[i][1];
    var res = resolveBus(r[key], doc, dir);
    if (!res || res.course.seats === null) continue;
    var prev = own ? resolveBus(own[key], doc, dir) : null;
    var ownPrev = prev && prev.course.id === res.course.id ? own[key].seats : 0;
    if (r[key].seats > ownPrev && load[res.course.id] + r[key].seats > res.course.seats) return SEATS_GONE;
  }
  return null;
}

/** Wybór kursu i przystanku w odpowiedzi gościa: komunikat błędu albo null. */
function busChoiceProblem_(b, doc, dir) {
  if (b.stop != null && (typeof b.stop !== "string" || b.stop.length > MAX_NAME)) return "Nieprawidłowy przystanek";
  if (b.course != null && typeof b.course !== "string") return STOP_REJECTED;
  var list = coursesOf_(doc).filter(function (c) {
    return c.dir === dir;
  });
  if (!doc || !Array.isArray(doc.courses)) return dir === "there" && b.course == null ? null : STOP_REJECTED;
  if (b.course == null) return list.length || b.stop != null ? STOP_REJECTED : null;
  var c = findById_(list, b.course);
  if (!c || (b.stop != null && !findById_(c.stops, b.stop))) return STOP_REJECTED;
  return null;
}

/** Przeniesienie gościa przez panel na kurs courseId (kierunek dir): { response } albo { error }. */
function applyBusMove(resp, doc, dir, courseId, stopId) {
  if (!resp) return { error: "Ten gość nie ma odpowiedzi" };
  var c = findById_(coursesOf_(doc), courseId);
  if (!c || c.dir !== dir) return { error: "Wybierz kurs z listy" };
  var s = stopId == null ? null : findById_(c.stops, stopId);
  if (stopId != null ? !s : c.stops.length > 0) return { error: STOP_REJECTED };
  var key = dir === "there" ? "bus" : "busBack";
  var base = resp[key] && resp[key].wanted ? resp[key] : dir === "back" && resp.bus && resp.bus.wanted ? resp.bus : null;
  if (!base) return { error: "Ten gość nie jedzie autobusem" };
  var out = JSON.parse(JSON.stringify(resp));
  out[key] = { wanted: true, seats: base.seats, course: c.id, stop: s ? s.id : null, label: busLabel(c, s) };
  out.movedBy = "panel";
  return { response: out };
}

/**
 * Trasa dla kierowcy: sekcja na kurs (kolejność dokumentu) z przystankami (także pustymi), nazwami spoza listy
 * i „bez przystanku”; na końcu sekcja { course: null } dla wyborów spoza transportu. Ta sama reguła co src/admin/transport.ts.
 */
function driverManifest(doc, invitations) {
  function entry(kind, s, name) {
    return { kind: kind, id: s ? s.id : null, name: name, time: s ? s.time : null, lat: s ? s.lat : null, lng: s ? s.lng : null, seats: 0, who: [] };
  }
  function section(course) {
    return {
      course: course,
      stops: course ? course.stops.map(function (s) {
        return entry("stop", s, s.name);
      }) : [],
      unknown: Object.create(null),
      none: entry("none", null, null),
    };
  }
  var courses = coursesOf_(doc);
  var byId = Object.create(null);
  var sections = courses.map(function (c) {
    return (byId[c.id] = section(c));
  });
  var extra = section(null);
  invitations.forEach(function (inv) {
    var resp = inv.response;
    if (!resp) return;
    BUS_KEYS_.forEach(function (kd) {
      var b = resp[kd[0]];
      if (!b || b.wanted !== true) return;
      var res = resolveBus(b, doc, kd[1]);
      var sec = res ? byId[res.course.id] : extra;
      var e;
      if (res && res.stop) {
        e = sec.stops[res.course.stops.indexOf(res.stop)];
      } else if (res && !res.lost) {
        e = sec.none;
      } else {
        var name = b.label || b.stop || (kd[1] === "there" ? "Dojazd" : "Powrót");
        e = sec.unknown[name] || (sec.unknown[name] = entry("unknown", null, name));
      }
      e.seats += b.seats;
      e.who.push({ name: inv.envelopeName, seats: b.seats });
    });
  });
  function entries(sec) {
    var out = sec.stops.slice();
    Object.keys(sec.unknown)
      .sort(function (a, b) {
        return a.localeCompare(b, "pl");
      })
      .forEach(function (k) {
        out.push(sec.unknown[k]);
      });
    if (sec.none.seats > 0) out.push(sec.none);
    return out;
  }
  var out = sections.map(function (sec) {
    var c = sec.course;
    return { course: { id: c.id, dir: c.dir, time: c.time, seats: c.seats, place: c.place }, entries: entries(sec) };
  });
  var rest = entries(extra);
  if (rest.length) out.push({ course: null, entries: rest });
  return out;
}

if (typeof module !== "undefined") {
  module.exports = {
    isWeddingDay: isWeddingDay,
    validJamUrl: validJamUrl,
    validateSong: validateSong,
    validateHallDoc: validateHallDoc,
    validatePlannerDoc: validatePlannerDoc,
    validateTransportDoc: validateTransportDoc,
    normalizeTransportDoc: normalizeTransportDoc,
    busLabel: busLabel,
    resolveBus: resolveBus,
    courseLoad: courseLoad,
    seatProblem: seatProblem,
    applyBusMove: applyBusMove,
    driverManifest: driverManifest,
    TRANSPORT_MAX_STOPS: TRANSPORT_MAX_STOPS,
    TRANSPORT_MAX_COURSES: TRANSPORT_MAX_COURSES,
    hallVersionOk: hallVersionOk,
    seatablePeople: seatablePeople,
    buildDay: buildDay,
    SONG_HEADERS: SONG_HEADERS,
    parseFlag: parseFlag,
    generateCode: generateCode,
    rowToInvitation: rowToInvitation,
    responseToRow: responseToRow,
    safeCell: safeCell,
    validateResponse: validateResponse,
    rateLimitOk: rateLimitOk,
    photoRateLimitOk: photoRateLimitOk,
    rateBucketKey: rateBucketKey,
    photoAccessOk: photoAccessOk,
    photoFileName: photoFileName,
    photoListFromRows: photoListFromRows,
    splitChunks: splitChunks,
    asciiJson: asciiJson,
    validUploadId: validUploadId,
    PHOTO_HEADERS: PHOTO_HEADERS,
    MAX_PHOTO_BASE64: MAX_PHOTO_BASE64,
    deadlinePassed: deadlinePassed,
    normalizeResponse: normalizeResponse,
    warsawDate: warsawDate,
    RATE_LIMIT_WINDOW_SEC: RATE_LIMIT_WINDOW_SEC,
    validateAdminPassword: validateAdminPassword,
    MAX_ADMIN_PASSWORD: MAX_ADMIN_PASSWORD,
    hashPassword: hashPassword,
    safeEqual: safeEqual,
    makeToken: makeToken,
    verifyToken: verifyToken,
    loginAllowed: loginAllowed,
    validateInvitationInput: validateInvitationInput,
    adminCells: adminCells,
    isDeletedRow: isDeletedRow,
    rowToAdminInvitation: rowToAdminInvitation,
    linkFormula: linkFormula,
    columnLetter: columnLetter,
    MIN_ADMIN_PASSWORD: MIN_ADMIN_PASSWORD,
    ADMIN_TOKEN_TTL_MS: ADMIN_TOKEN_TTL_MS,
    ADMIN_HASH_ITERATIONS: ADMIN_HASH_ITERATIONS,
    ADMIN_LOGIN_WINDOW_SEC: ADMIN_LOGIN_WINDOW_SEC,
    ADMIN_LOGIN_MAX_FAILS: ADMIN_LOGIN_MAX_FAILS,
    COL_DELETED: COL_DELETED,
  };
}
