/**
 * Code.js — Web App (doGet / doPost). Cienka warstwa na usługach Google;
 * cała logika decyzyjna jest w Logic.js.
 *
 * Protokół (zgodny z src/api/client.ts):
 *   GET  ?action=invitation&code=X          -> { ok:true, invitation } | { ok:false, error }
 *   POST {action:"rsvp", code, response}    -> { ok:true, submittedAt } | { ok:false, error }
 *   GET  ?action=photos&code=X              -> { ok:true, photos:[Photo] } | { ok:false, error }
 *   POST {action:"photo", code, base64, mime:"image/jpeg", author} -> { ok:true, photo:Photo } | { ok:false, error }
 * Photo = { id, thumbUrl, fullUrl, author, createdAt }. Zdjęcia: kod zaproszenia LUB EVENT_CODE, inaczej forbidden;
 * brak PHOTOS_FOLDER_ID / błąd Dysku / zły plik lub >4 MB -> server; limit 60 na kod / 10 min -> rate_limited.
 * Panel: POST {action:"admin", op, token?...} — patrz sekcja „Panel administratora” niżej.
 * Błędy: not_found | deadline | forbidden | rate_limited | server
 */

var SHEET_INVITATIONS = "Zaproszenia";
var SHEET_RESPONSES = "Odpowiedzi";
var COL_CODE_RESP = 2; // B: Kod
var COL_CURRENT = 14; // N: Aktualna
var COL_JSON = 15; // O: JSON

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(error, message) {
  var o = { ok: false, error: error };
  if (message) o.message = message;
  return jsonOut_(o);
}

function normalizeCode_(c) {
  return String(c == null ? "" : c).trim().toUpperCase();
}

function prop_(name) {
  return PropertiesService.getScriptProperties().getProperty(name) || "";
}

function nowMs_() {
  return Date.now();
}

/**
 * Licznik żądań na kod w stałym oknie 10 min (CacheService): klucz zawiera numer okna,
 * TTL = długość okna, więc kubełek sam wygasa (ruch nie przedłuża blokady).
 * okFn(count) -> true, gdy wolno. Zwraca true, gdy wolno.
 */
function checkRate_(code, prefix, okFn) {
  var cache = CacheService.getScriptCache();
  var key = rateBucketKey(prefix || "rl_", code.slice(0, 32), nowMs_(), RATE_LIMIT_WINDOW_SEC);
  var count = Number(cache.get(key) || 0);
  if (!(okFn || rateLimitOk)(count)) return false;
  cache.put(key, String(count + 1), RATE_LIMIT_WINDOW_SEC);
  return true;
}

function readInvitationRows_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_INVITATIONS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  return values.slice(1).map(function (r) {
    var o = {};
    headers.forEach(function (h, i) {
      o[h] = r[i];
    });
    return o;
  });
}

/** Najnowsza (Aktualna = TAK) odpowiedź dla kodu albo null. */
function findLatestResponse_(code) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return null;
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, COL_JSON).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    var row = values[i];
    if (normalizeCode_(row[COL_CODE_RESP - 1]) === code && parseFlag(row[COL_CURRENT - 1])) {
      try {
        return JSON.parse(row[COL_JSON - 1]);
      } catch (err) {
        return null;
      }
    }
  }
  return null;
}

function findInvitation_(code) {
  if (!code) return null;
  var rows = readInvitationRows_();
  for (var i = 0; i < rows.length; i++) {
    if (normalizeCode_(rows[i]["Kod"]) === code) {
      if (isDeletedRow(rows[i])) return null; // usunięte = nie istnieje (kody nie są używane ponownie)
      var inv = rowToInvitation(rows[i], null);
      inv.code = code;
      if (inv.people.length === 0) return null;
      inv.response = findLatestResponse_(code);
      return inv;
    }
  }
  return null;
}

function warsawDateGas_(now) {
  return Utilities.formatDate(now, "Europe/Warsaw", "yyyy-MM-dd");
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var code = normalizeCode_(p.code);
    if (!code) return fail_("not_found");
    if (p.action === "photos") return handlePhotoList_(code);
    if (!checkRate_(code)) return fail_("rate_limited");

    if (p.action === "invitation") {
      var inv = findInvitation_(code);
      return inv ? jsonOut_({ ok: true, invitation: inv }) : fail_("not_found");
    }
    return fail_("not_found");
  } catch (err) {
    console.error(err);
    return fail_("server");
  }
}

function doPost(e) {
  try {
    var body;
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || "");
    } catch (err) {
      return fail_("server", "Nieprawidłowe dane");
    }
    if (body && body.action === "admin") return handleAdmin_(body);
    var code = normalizeCode_(body && body.code);
    if (!code) return fail_("not_found");
    if (body.action === "photo") return handlePhotoUpload_(code, body);
    if (!checkRate_(code)) return fail_("rate_limited");

    if (body.action === "rsvp") return handleRsvp_(code, body.response);
    return fail_("not_found");
  } catch (err) {
    console.error(err);
    return fail_("server");
  }
}

function handleRsvp_(code, response) {
  var now = new Date();
  var deadline = prop_("RSVP_DEADLINE");
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline.trim())) console.warn("RSVP_DEADLINE ma zły format (wymagane RRRR-MM-DD) — ignoruję");
  if (deadlinePassed(deadline, now, warsawDateGas_)) return fail_("deadline");

  var inv = findInvitation_(code);
  if (!inv) return fail_("not_found");

  var problem = validateResponse(response, inv);
  if (problem) return fail_("server", problem);

  var clean = normalizeResponse(response, inv);
  clean.submittedAt = now.toISOString();

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_RESPONSES);
    if (!sheet) return fail_("server", "Brak arkusza Odpowiedzi");
    var last = sheet.getLastRow();
    if (last >= 2) {
      var codes = sheet.getRange(2, COL_CODE_RESP, last - 1, 1).getValues();
      var cur = sheet.getRange(2, COL_CURRENT, last - 1, 1).getValues();
      var changed = false;
      for (var i = 0; i < codes.length; i++) {
        if (normalizeCode_(codes[i][0]) === code && parseFlag(cur[i][0])) {
          cur[i][0] = "NIE";
          changed = true;
        }
      }
      if (changed) sheet.getRange(2, COL_CURRENT, last - 1, 1).setValues(cur);
    }
    sheet.appendRow(responseToRow(code, clean, inv, now));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return jsonOut_({ ok: true, submittedAt: clean.submittedAt });
}

// ---- Galeria zdjęć ----

/** prefix: "rlp_" = wysyłki, "rll_" = odczyty listy (osobne liczniki); kod wydarzenia ma wyższe limity. */
function photoRate_(code, prefix, isEvent) {
  var kind = prefix === "rll_" ? "list" : "upload";
  return checkRate_(code, prefix, function (count) {
    return photoRateLimitOk(count, kind, isEvent);
  });
}

function isEventCode_(code) {
  var e = normalizeEventCode(prop_("EVENT_CODE"));
  return e !== "" && normalizeEventCode(code) === e;
}

function photoListCacheKey_() {
  return "pl_" + prop_("PHOTOS_FOLDER_ID");
}

function photoUrl_(id, width) {
  return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w" + width;
}

function toPhoto_(file) {
  var id = file.getId();
  return {
    id: id,
    thumbUrl: photoUrl_(id, 600),
    fullUrl: photoUrl_(id, 2000),
    author: file.getDescription() || "",
    createdAt: file.getDateCreated().toISOString(),
  };
}

/** Zwraca { folder } albo { error } (forbidden / server). Kolejność: dostęp, potem folder. */
function photoContext_(code) {
  var inv = findInvitation_(code);
  if (!photoAccessOk(code, prop_("EVENT_CODE"), !!inv)) return { error: "forbidden" };
  var folderId = prop_("PHOTOS_FOLDER_ID");
  if (!folderId) {
    console.error("Brak właściwości PHOTOS_FOLDER_ID");
    return { error: "server" };
  }
  try {
    return { folder: DriveApp.getFolderById(folderId), inv: inv };
  } catch (err) {
    console.error(err);
    return { error: "server" };
  }
}

function handlePhotoList_(code) {
  var ctx = photoContext_(code);
  if (ctx.error) return fail_(ctx.error);
  if (!photoRate_(code, "rll_", isEventCode_(code))) return fail_("rate_limited");
  var cache = CacheService.getScriptCache();
  var key = photoListCacheKey_();
  var cached = cache.get(key);
  if (cached) {
    try {
      return jsonOut_({ ok: true, photos: JSON.parse(cached) });
    } catch (err) {
      /* zepsuty wpis — odbuduj */
    }
  }
  var items = [];
  var files = ctx.folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.isTrashed()) continue;
    var photo = toPhoto_(f);
    items.push({ t: new Date(photo.createdAt).getTime(), p: photo });
  }
  items.sort(function (a, b) {
    return b.t - a.t;
  });
  var photos = items.map(function (x) {
    return x.p;
  });
  var json = JSON.stringify(photos);
  if (json.length <= PHOTO_LIST_CACHE_MAX_BYTES) cache.put(key, json, PHOTO_LIST_CACHE_SEC);
  return jsonOut_({ ok: true, photos: photos });
}

function handlePhotoUpload_(code, body) {
  var ctx = photoContext_(code);
  if (ctx.error) return fail_(ctx.error);
  if (!photoRate_(code, "rlp_", isEventCode_(code))) return fail_("rate_limited");
  var b64 = body.base64;
  if (typeof b64 !== "string" || !b64 || b64.length > MAX_PHOTO_BASE64) return fail_("server", "Nieprawidłowe zdjęcie");
  if (body.mime !== "image/jpeg") return fail_("server", "Tylko JPEG");
  var bytes;
  try {
    bytes = Utilities.base64Decode(b64);
  } catch (err) {
    return fail_("server", "Nieprawidłowe zdjęcie");
  }
  // sygnatura JPEG: FF D8 FF (bajty w Apps Script są ze znakiem)
  if (!bytes || bytes.length < 4 || (bytes[0] & 255) !== 0xff || (bytes[1] & 255) !== 0xd8 || (bytes[2] & 255) !== 0xff) {
    return fail_("server", "Nieprawidłowe zdjęcie");
  }
  var author = String(body.author == null ? "" : body.author).trim().slice(0, 100);
  if (!author && ctx.inv) author = ctx.inv.envelopeName;
  var now = new Date();
  var file = ctx.folder.createFile(Utilities.newBlob(bytes, "image/jpeg", photoFileName(now, author)));
  file.setDescription(author);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  CacheService.getScriptCache().remove(photoListCacheKey_()); // uploader od razu widzi swoje zdjęcie
  return jsonOut_({ ok: true, photo: toPhoto_(file) });
}

// ---- Panel administratora ----
// Protokół: POST {action:"admin", op, token?, ...} — login | list | save | delete | history.
// Błędy: unauthorized | rate_limited | invalid (+message) | not_found | server.
// Hasło: tylko solony skrót (ADMIN_PASSWORD_SALT / ADMIN_PASSWORD_HASH) i sekret tokenów (ADMIN_TOKEN_SECRET)
// w Script Properties. Hasło i token nigdy nie są logowane ani zapisywane.

var ADMIN_FAIL_KEY = "adm_fail";

function sha256Hex_(s) {
  return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

function hmacHex_(msg, key) {
  return bytesToHex_(Utilities.computeHmacSha256Signature(msg, key));
}

function bytesToHex_(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out;
}

function handleAdmin_(body) {
  if (body.op === "login") return adminLogin_(body.password);
  if (!verifyToken(body.token, Date.now(), prop_("ADMIN_TOKEN_SECRET"), hmacHex_)) return fail_("unauthorized");
  switch (body.op) {
    case "list":
      return adminList_();
    case "save":
      return adminSave_(body.invitation);
    case "delete":
      return adminDelete_(normalizeCode_(body.code));
    case "history":
      return adminHistory_(normalizeCode_(body.code));
  }
  return fail_("invalid", "Nieznana operacja");
}

/** Rezerwuje próbę logowania PRZED drogim haszowaniem (krótki lock tylko na odczyt+zapis licznika). */
function reserveLoginAttempt_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return "busy";
  try {
    var cache = CacheService.getScriptCache();
    var failed = Number(cache.get(ADMIN_FAIL_KEY) || 0);
    if (!loginAllowed(failed)) return "limited";
    cache.put(ADMIN_FAIL_KEY, String(failed + 1), ADMIN_LOGIN_WINDOW_SEC);
    return "ok";
  } finally {
    lock.releaseLock();
  }
}

/**
 * Każda próba liczy się jako nieudana od razu (rezerwacja); po udanym logowaniu licznik jest cofany o 1,
 * więc poprawne logowania nie zużywają limitu, a równoległe zgadywanie nie obejdzie 5 prób.
 */
function adminLogin_(password) {
  var slot = reserveLoginAttempt_();
  if (slot === "busy") return fail_("server", "Zajęte, spróbuj ponownie");
  if (slot === "limited") return fail_("rate_limited");
  var salt = prop_("ADMIN_PASSWORD_SALT");
  var hash = prop_("ADMIN_PASSWORD_HASH");
  var secret = prop_("ADMIN_TOKEN_SECRET");
  var ok =
    validateAdminPassword(password) === null &&
    !!salt && !!hash && !!secret &&
    safeEqual(hashPassword(password, salt, sha256Hex_), hash);
  if (!ok) return fail_("unauthorized");
  releaseLoginAttempt_();
  var expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  return jsonOut_({ ok: true, token: makeToken(expiresAt, secret, hmacHex_), expiresAt: expiresAt });
}

function releaseLoginAttempt_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // najwyżej licznik zostaje wyższy — bezpieczniej
  try {
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get(ADMIN_FAIL_KEY) || 0);
    if (n > 0) cache.put(ADMIN_FAIL_KEY, String(n - 1), ADMIN_LOGIN_WINDOW_SEC);
  } finally {
    lock.releaseLock();
  }
}

/** Arkusz Zaproszenia: nagłówki + wiersze jako obiekty z numerem wiersza arkusza (od 1). */
function readInvitationTable_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_INVITATIONS);
  if (!sheet) return null;
  var values = sheet.getLastRow() < 1 ? [[]] : sheet.getDataRange().getValues();
  var headers = values[0].map(String);
  var rows = values.slice(1).map(function (r, idx) {
    var o = {};
    headers.forEach(function (h, i) {
      o[h] = r[i];
    });
    return { rowNo: idx + 2, obj: o };
  });
  return { sheet: sheet, headers: headers, rows: rows };
}

/** Zwraca numer kolumny (od 1) nagłówka; dopisuje go na końcu, jeśli brakuje (migracja starego arkusza). */
function ensureColumn_(table, name) {
  var i = table.headers.indexOf(name);
  if (i >= 0) return i + 1;
  table.headers.push(name);
  table.sheet.getRange(1, table.headers.length).setValues([[name]]);
  return table.headers.length;
}

/** Wszystkie odpowiedzi: [{code, current, submittedAt, response}] w kolejności arkusza. */
function readAllResponses_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_RESPONSES);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, COL_JSON).getValues();
  var out = [];
  values.forEach(function (row) {
    var parsed = null;
    try {
      parsed = JSON.parse(row[COL_JSON - 1]);
    } catch (err) {
      parsed = null;
    }
    if (!parsed) return;
    var t = row[0];
    var submittedAt = parsed.submittedAt || (t instanceof Date ? t.toISOString() : String(t || ""));
    out.push({
      code: normalizeCode_(row[COL_CODE_RESP - 1]),
      current: parseFlag(row[COL_CURRENT - 1]),
      submittedAt: submittedAt,
      response: parsed,
    });
  });
  return out;
}

function latestFor_(responses, code) {
  for (var i = responses.length - 1; i >= 0; i--) {
    if (responses[i].code === code && responses[i].current) {
      return { submittedAt: responses[i].submittedAt, response: responses[i].response };
    }
  }
  return null;
}

function adminList_() {
  var table = readInvitationTable_();
  var responses = readAllResponses_();
  var list = [];
  if (table) {
    table.rows.forEach(function (r) {
      if (isDeletedRow(r.obj)) return;
      var code = normalizeCode_(r.obj["Kod"]);
      if (!code) return;
      var a = rowToAdminInvitation(r.obj, latestFor_(responses, code));
      a.code = code;
      list.push(a);
    });
  }
  var eventCode = normalizeEventCode(prop_("EVENT_CODE"));
  return jsonOut_({ ok: true, invitations: list, eventCode: eventCode || null, generatedAt: new Date().toISOString() });
}

function adminSave_(input) {
  var problem = validateInvitationInput(input);
  if (problem) return fail_("invalid", problem);
  var cells = adminCells(input);
  var code = normalizeCode_(input.code);
  var siteUrl = prop_("SITE_URL").replace(/\/+$/, "");

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var table = readInvitationTable_();
    if (!table) return fail_("server", "Brak arkusza Zaproszenia");
    var codeCol = ensureColumn_(table, "Kod");
    var linkCol = ensureColumn_(table, "Link");
    ensureColumn_(table, COL_DELETED);
    var colOf = function (name) {
      return ensureColumn_(table, name);
    };
    var rowObj;
    if (code) {
      var found = null;
      table.rows.forEach(function (r) {
        if (!found && normalizeCode_(r.obj["Kod"]) === code && !isDeletedRow(r.obj)) found = r;
      });
      if (!found) return fail_("not_found");
      var keys = Object.keys(cells);
      for (var i = 0; i < keys.length; i++) {
        table.sheet.getRange(found.rowNo, colOf(keys[i])).setValues([[cells[keys[i]]]]);
        found.obj[keys[i]] = cells[keys[i]];
      }
      if (siteUrl) {
        var f = linkFormula(siteUrl, columnLetter(codeCol), found.rowNo);
        table.sheet.getRange(found.rowNo, linkCol).setValues([[f]]);
      }
      rowObj = found.obj;
    } else {
      Object.keys(cells).forEach(function (k) {
        colOf(k);
      });
      var existing = new Set();
      table.rows.forEach(function (r) {
        var c = normalizeCode_(r.obj["Kod"]);
        if (c) existing.add(c);
      });
      code = generateCode(existing, Math.random);
      var rowNo = table.sheet.getLastRow() + 1;
      rowObj = {};
      table.headers.forEach(function (h) {
        rowObj[h] = "";
      });
      Object.keys(cells).forEach(function (k) {
        rowObj[k] = cells[k];
      });
      rowObj["Kod"] = code;
      rowObj["Link"] = siteUrl ? linkFormula(siteUrl, columnLetter(codeCol), rowNo) : "";
      table.sheet.appendRow(
        table.headers.map(function (h) {
          return rowObj[h];
        })
      );
    }
    SpreadsheetApp.flush();
    var a = rowToAdminInvitation(rowObj, latestFor_(readAllResponses_(), code));
    a.code = code;
    return jsonOut_({ ok: true, invitation: a });
  } finally {
    lock.releaseLock();
  }
}

function adminDelete_(code) {
  if (!code) return fail_("not_found");
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var table = readInvitationTable_();
    if (!table) return fail_("server", "Brak arkusza Zaproszenia");
    var found = null;
    table.rows.forEach(function (r) {
      if (!found && normalizeCode_(r.obj["Kod"]) === code && !isDeletedRow(r.obj)) found = r;
    });
    if (!found) return fail_("not_found");
    var col = ensureColumn_(table, COL_DELETED);
    table.sheet.getRange(found.rowNo, col).setValues([[new Date().toISOString()]]);
    SpreadsheetApp.flush();
    return jsonOut_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function adminHistory_(code) {
  var list = readAllResponses_()
    .filter(function (r) {
      return r.code === code;
    })
    .map(function (r) {
      return { submittedAt: r.submittedAt, response: r.response };
    })
    .reverse();
  return jsonOut_({ ok: true, responses: list });
}
