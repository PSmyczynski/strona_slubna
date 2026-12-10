/**
 * Code.js — Web App (doGet / doPost). Cienka warstwa na usługach Google;
 * cała logika decyzyjna jest w Logic.js.
 *
 * Protokół (zgodny z src/api/client.ts):
 *   GET  ?action=invitation&code=X          -> { ok:true, invitation } | { ok:false, error }
 *   POST {action:"rsvp", code, response}    -> { ok:true, submittedAt } | { ok:false, error }
 *   GET  ?action=photos&code=X              -> { ok:true, photos:[Photo] } | { ok:false, error }
 *   POST {action:"photo", code, base64, mime:"image/jpeg", author, uploadId?} -> { ok:true, photo:Photo+deleteToken }
 *   POST {action:"photoDelete", code, id, token} -> { ok:true } | { ok:false, error: forbidden | not_found | ... }
 * Photo = { id, author, createdAt } (adresy miniatur strona składa z id). Zdjęcia: kod zaproszenia LUB EVENT_CODE,
 * inaczej forbidden; brak PHOTOS_FOLDER_ID / błąd Dysku / zły plik lub >4 MB -> server; limit 60 na kod / 10 min
 * (kod wydarzenia: 300) -> rate_limited. Ten sam uploadId przez godzinę zwraca to samo zdjęcie (ponowienie bez duplikatu).
 * deleteToken = HMAC(id) — tylko urządzenie, które wysłało zdjęcie, może je usunąć.
 *   GET  ?action=day&code=X                 -> { ok:true, day:DayInfo }  (kod osobisty lub EVENT_CODE, inaczej forbidden)
 *   POST {action:"song", code, song, from}  -> { ok:true }  (tylko w dniu WEDDING_DATE, inaczej forbidden)
 *   POST {action:"dj", op:"list"|"mark", key, id?, played?} -> { ok:true, songs? }  (key = DJ_KEY, inaczej forbidden)
 *   POST {action:"driver", key}             -> { ok:true, courses:[driverManifest] }  (key = DRIVER_KEY z panelu, inaczej forbidden)
 * Zaproszenie ma też transport: { courses: [{id, dir, time, seats, free, placeName, stops:[{id, name, time}]}] } z zakładki
 * „Transport” albo null (transport niezapisany — strona bierze listę przystanków z configu). free = wolne miejsca bez tego zaproszenia.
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

/** Zaproszenie bez odpowiedzi RSVP (czyta tylko zakładkę Zaproszenia) albo null. */
function findInvitationBasic_(code) {
  if (!code) return null;
  var rows = readInvitationRows_();
  for (var i = 0; i < rows.length; i++) {
    if (normalizeCode_(rows[i]["Kod"]) === code) {
      if (isDeletedRow(rows[i])) return null; // usunięte = nie istnieje (kody nie są używane ponownie)
      var inv = rowToInvitation(rows[i], null);
      inv.code = code;
      return inv.people.length === 0 ? null : inv;
    }
  }
  return null;
}

/** Nowa bieżąca odpowiedź zaproszenia (poprzednie: Aktualna = NIE). Wołać pod blokadą; błąd → odpowiedź fail_. */
function replaceCurrentResponse_(code, response, inv, now) {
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
  sheet.appendRow(responseToRow(code, response, inv, now));
  SpreadsheetApp.flush();
  return null;
}

function findInvitation_(code) {
  var inv = findInvitationBasic_(code);
  if (inv) {
    inv.response = findLatestResponse_(code);
    inv.transport = guestTransport_(code);
  }
  return inv;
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
    if (p.action === "day") return handleDay_(code);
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
    if (body && body.action === "dj") return handleDj_(body);
    if (body && body.action === "driver") return handleDriver_(body);
    var code = normalizeCode_(body && body.code);
    if (!code) return fail_("not_found");
    if (body.action === "song") return handleSong_(code, body);
    if (body.action === "photo") return handlePhotoUpload_(code, body);
    if (body.action === "photoDelete") return handlePhotoDelete_(code, body);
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

  var doc = transportDoc_();
  var problem = validateResponse(response, inv, doc);
  if (problem) return fail_("server", problem);

  var clean = normalizeResponse(response, inv, doc);
  clean.submittedAt = now.toISOString();

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var full = doc && seatProblem(doc, adminInvitations_(), code, clean);
    if (full) return fail_("server", full);
    var err = replaceCurrentResponse_(code, clean, inv, now);
    if (err) return err;
  } finally {
    lock.releaseLock();
  }
  return jsonOut_({ ok: true, submittedAt: clean.submittedAt });
}

// ---- Galeria zdjęć ----
// Spis zdjęć to zakładka „Zdjęcia” (Czas | ID | Autor | Kod | Usunięte), dopisywana przy każdej wysyłce. Lista dla
// gości czyta tylko ją (jeden odczyt arkusza, bez przeglądania Dysku) i trzyma wynik 30 s w cache, w częściach
// < 100 KB — dzięki temu galeria działa szybko także przy tysiącach zdjęć. Ukrycie zdjęcia: cokolwiek w kolumnie
// „Usunięte” (albo kosz na Dysku i menu Wesele → Uzgodnij zdjęcia z Dyskiem).

var SHEET_PHOTOS = "Zdjęcia";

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

/** Klucz listy w cache (liczba części); części to `<klucz>_0`, `<klucz>_1`… */
function photoListCacheKey_() {
  return "pl2_" + prop_("PHOTOS_FOLDER_ID");
}

/**
 * Dostęp do galerii: { isEvent, inv } albo { error: "forbidden" }. Kod wydarzenia nie czyta arkusza;
 * kod osobisty czyta tylko zakładkę Zaproszenia (bez odpowiedzi RSVP).
 */
function photoAccess_(code) {
  var isEvent = isEventCode_(code);
  var inv = isEvent ? null : findInvitationBasic_(code);
  if (!photoAccessOk(code, prop_("EVENT_CODE"), !!inv)) return { error: "forbidden" };
  return { isEvent: isEvent, inv: inv };
}

/** Folder zdjęć na Dysku albo null (brak PHOTOS_FOLDER_ID / brak dostępu). */
function photoFolder_() {
  var folderId = prop_("PHOTOS_FOLDER_ID");
  if (!folderId) {
    console.error("Brak właściwości PHOTOS_FOLDER_ID");
    return null;
  }
  try {
    return DriveApp.getFolderById(folderId);
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Zakładka z nagłówkiem; z create = true tworzy ją (pod blokadą — dwa pierwsze zapisy naraz). */
/** textCols (np. "C:D"): przy tworzeniu zakładki format tekstowy, żeby arkusz nie zamieniał tekstu gości na daty/liczby. */
function tab_(name, headers, create, textCols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (sheet || !create) return sheet;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return null;
  try {
    sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(headers);
      if (textCols) sheet.getRange(textCols).setNumberFormat("@");
    }
    return sheet;
  } finally {
    lock.releaseLock();
  }
}

/** Zakładka „Zdjęcia”; z create = true tworzy ją z nagłówkiem. */
function photoSheet_(create) {
  return tab_(SHEET_PHOTOS, PHOTO_HEADERS, create);
}

/** Wiersze zakładki „Zdjęcia” bez nagłówka. */
function photoRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, PHOTO_HEADERS.length).getValues();
}

/** Lista z cache albo null (brak, wygasła albo brakuje którejś części). */
function readPhotoListCache_() {
  var cache = CacheService.getScriptCache();
  var key = photoListCacheKey_();
  var n = Number(cache.get(key) || 0);
  if (!(n > 0)) return null;
  var keys = [];
  for (var i = 0; i < n; i++) keys.push(key + "_" + i);
  var parts = cache.getAll(keys);
  var json = "";
  for (var j = 0; j < n; j++) {
    if (parts[keys[j]] == null) return null;
    json += parts[keys[j]];
  }
  try {
    return JSON.parse(json);
  } catch (err) {
    return null; // zepsuty wpis — odbuduj z arkusza
  }
}

function writePhotoListCache_(photos) {
  var chunks = splitChunks(asciiJson(photos), PHOTO_LIST_CHUNK_CHARS);
  if (chunks.length > PHOTO_LIST_MAX_CHUNKS) return;
  var key = photoListCacheKey_();
  var values = {};
  chunks.forEach(function (c, i) {
    values[key + "_" + i] = c;
  });
  var cache = CacheService.getScriptCache();
  cache.putAll(values, PHOTO_LIST_CACHE_SEC);
  cache.put(key, String(chunks.length), PHOTO_LIST_CACHE_SEC); // na końcu: bez licznika nikt nie czyta części
}

function invalidatePhotoList_() {
  CacheService.getScriptCache().remove(photoListCacheKey_());
}

/** Właściwość skryptu tworzona raz, przy pierwszym użyciu (pod blokadą): make() daje wartość. */
function propOnce_(name, make) {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty(name);
  if (s) return s;
  var lock = LockService.getScriptLock();
  var locked = lock.tryLock(10000);
  try {
    s = props.getProperty(name);
    if (!s) {
      s = make();
      props.setProperty(name, s);
    }
    return s;
  } finally {
    if (locked) lock.releaseLock();
  }
}

/** Sekret tokenów usuwania zdjęć — tworzony raz, przy pierwszym zdjęciu. */
function photoSecret_() {
  return propOnce_("PHOTO_TOKEN_SECRET", function () {
    return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").toLowerCase();
  });
}

function photoDeleteToken_(id) {
  return hmacHex_("photo:" + id, photoSecret_());
}

function handlePhotoList_(code) {
  var ctx = photoAccess_(code);
  if (ctx.error) return fail_(ctx.error);
  if (!photoRate_(code, "rll_", ctx.isEvent)) return fail_("rate_limited");
  var photos = readPhotoListCache_();
  if (!photos) {
    photos = photoListFromRows(photoRows_(photoSheet_(false)));
    writePhotoListCache_(photos);
  }
  return jsonOut_({ ok: true, photos: photos });
}

/** Bajty JPEG-a z base64 (≤ 4 MB po zakodowaniu) albo null. */
function decodeJpeg_(b64) {
  if (typeof b64 !== "string" || !b64 || b64.length > MAX_PHOTO_BASE64) return null;
  var bytes;
  try {
    bytes = Utilities.base64Decode(b64);
  } catch (err) {
    return null;
  }
  // sygnatura JPEG: FF D8 FF (bajty w Apps Script są ze znakiem)
  if (!bytes || bytes.length < 4 || (bytes[0] & 255) !== 0xff || (bytes[1] & 255) !== 0xd8 || (bytes[2] & 255) !== 0xff) {
    return null;
  }
  return bytes;
}

function handlePhotoUpload_(code, body) {
  var ctx = photoAccess_(code);
  if (ctx.error) return fail_(ctx.error);
  var cache = CacheService.getScriptCache();
  var uploadKey = validUploadId(body.uploadId) ? "upk_" + code + "_" + body.uploadId : "";
  if (uploadKey) {
    var prev = cache.get(uploadKey);
    if (prev) {
      try {
        return jsonOut_({ ok: true, photo: JSON.parse(prev) }); // ponowienie: zdjęcie już jest
      } catch (err) {
        /* zepsuty wpis — wysyłamy normalnie */
      }
    }
  }
  if (!photoRate_(code, "rlp_", ctx.isEvent)) return fail_("rate_limited");
  var folder = photoFolder_();
  if (!folder) return fail_("server");
  if (body.mime !== "image/jpeg") return fail_("server", "Tylko JPEG");
  var bytes = decodeJpeg_(body.base64);
  if (!bytes) return fail_("server", "Nieprawidłowe zdjęcie");
  var author = String(body.author == null ? "" : body.author).trim().slice(0, 100);
  if (!author && ctx.inv) author = ctx.inv.envelopeName;
  var now = new Date();
  var file = folder.createFile(Utilities.newBlob(bytes, "image/jpeg", photoFileName(now, author)));
  file.setDescription(author);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var id = file.getId();
  var sheet = photoSheet_(true);
  if (sheet) sheet.appendRow([now, id, safeCell(author), code, ""]); // appendRow jest atomowe — bez blokady
  else console.error("Brak zakładki Zdjęcia — zdjęcie " + id + " nie trafiło na listę (napraw: Uzgodnij zdjęcia z Dyskiem)");
  invalidatePhotoList_(); // wszyscy od razu widzą nowe zdjęcie
  var photo = { id: id, author: author, createdAt: now.toISOString(), deleteToken: photoDeleteToken_(id) };
  if (uploadKey) cache.put(uploadKey, JSON.stringify(photo), PHOTO_UPLOAD_KEY_SEC);
  return jsonOut_({ ok: true, photo: photo });
}

/** Usunięcie zdjęcia przez gościa, który je wysłał (token z odpowiedzi na wysyłkę, trzymany w jego przeglądarce). */
function handlePhotoDelete_(code, body) {
  var ctx = photoAccess_(code);
  if (ctx.error) return fail_(ctx.error);
  if (!photoRate_(code, "rlp_", ctx.isEvent)) return fail_("rate_limited");
  var id = typeof body.id === "string" ? body.id : "";
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(id) || !safeEqual(body.token, photoDeleteToken_(id))) return fail_("forbidden");
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var sheet = photoSheet_(false);
    var rows = photoRows_(sheet);
    var hit = -1;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][1]).trim() === id && String(rows[i][4]).trim() === "") {
        hit = i;
        break;
      }
    }
    if (hit < 0) return fail_("not_found");
    sheet.getRange(hit + 2, PHOTO_HEADERS.indexOf("Usunięte") + 1).setValues([["usunięte przez gościa " + new Date().toISOString()]]);
  } finally {
    lock.releaseLock();
  }
  try {
    DriveApp.getFileById(id).setTrashed(true);
  } catch (err) {
    console.error(err); // wiersz i tak ukrywa zdjęcie na stronie
  }
  invalidatePhotoList_();
  return jsonOut_({ ok: true });
}

/**
 * Menu Wesele → Uzgodnij zdjęcia z Dyskiem: zdjęcia z kosza (albo skasowane) dostają wpis w „Usunięte”,
 * a pliki wrzucone ręcznie do folderu trafiają na listę. Zwraca { added, hidden }.
 */
function syncPhotoIndex_() {
  var folder = photoFolder_();
  if (!folder) throw new Error("Brak folderu zdjęć — sprawdź właściwość PHOTOS_FOLDER_ID");
  var sheet = photoSheet_(true);
  if (!sheet) throw new Error("Nie udało się utworzyć zakładki „Zdjęcia” — spróbuj ponownie");
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("Arkusz jest zajęty — spróbuj ponownie za chwilę");
  try {
    var files = {};
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      files[f.getId()] = f;
    }
    var col = PHOTO_HEADERS.indexOf("Usunięte") + 1;
    var known = {};
    var hidden = 0;
    photoRows_(sheet).forEach(function (r, i) {
      var id = String(r[1]).trim();
      if (!id) return;
      known[id] = true;
      var file = files[id];
      if (String(r[4]).trim() === "" && (!file || file.isTrashed())) {
        sheet.getRange(i + 2, col).setValues([["kosz na Dysku"]]);
        hidden++;
      }
    });
    var added = 0;
    Object.keys(files).forEach(function (id) {
      var file = files[id];
      if (known[id] || file.isTrashed()) return;
      sheet.appendRow([file.getDateCreated(), id, safeCell(file.getDescription() || ""), "", ""]);
      added++;
    });
    invalidatePhotoList_();
    return { added: added, hidden: hidden };
  } finally {
    lock.releaseLock();
  }
}

// ---- Panel administratora ----
// Protokół: POST {action:"admin", op, token?, ...} — login | list | save | delete | history | hallGet | hallSave |
// hallImage | settingsGet | settingsSave | plannerGet | plannerSave {doc} (planer: budżet i zadania, wersja jak plan sali).
// transportGet -> {doc, driverKey} | transportSave {doc} (kursy, wersja jak planer) | driverKeyNew -> {driverKey} (nowy link kierowcy) |
// busMove {code, dir, course, stop} (przeniesienie gościa na kurs — nowa bieżąca odpowiedź z movedBy:"panel").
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
    case "hallGet":
      return jsonOut_({ ok: true, doc: readHallDoc_() || { hall: { imageId: null, aspect: 1.5, tables: [] }, assignments: {}, version: 0 } });
    case "hallSave":
      return adminHallSave_(body.doc);
    case "hallImage":
      return adminHallImage_(body.base64);
    case "settingsGet":
      return jsonOut_({ ok: true, settings: settings_() });
    case "settingsSave":
      return adminSettingsSave_(body.jamUrl);
    case "plannerGet":
      return jsonOut_({ ok: true, doc: readJsonDoc_(SHEET_PLANNER) || { budget: null, items: [], tasks: [], version: 0 } });
    case "plannerSave":
      return adminPlannerSave_(body.doc);
    case "transportGet":
      return jsonOut_({ ok: true, doc: transportDoc_() || { version: 0, courses: null }, driverKey: prop_("DRIVER_KEY") || null });
    case "transportSave":
      return adminTransportSave_(body.doc);
    case "busMove":
      return adminBusMove_(body);
    case "driverKeyNew":
      return adminDriverKeyNew_();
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

/** Nieusunięte zaproszenia z aktualnymi odpowiedziami (format panelu). */
function adminInvitations_() {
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
  return list;
}

function adminList_() {
  var list = adminInvitations_();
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

// ---- Etapy strony: dzień wesela, piosenki, plan sali, ustawienia ----
// Plan sali: zakładka „Plan sali”, komórka A1 = JSON { hall, assignments, version } (zapis całości z kontrolą wersji).
// Rzut sali: podfolder „Plan sali” w folderze zdjęć — syncPhotoIndex_ czyta tylko pliki bezpośrednio w folderze
// zdjęć (getFiles nie schodzi do podfolderów), więc rzut nie trafia do galerii.
// Script Properties: WEDDING_DATE (RRRR-MM-DD; bez niej directory = null i piosenki forbidden), JAM_URL,
// DJ_KEY (tworzony przy pierwszym settingsGet).

var SHEET_HALL = "Plan sali";
var SHEET_SONGS = "Piosenki";
var SHEET_PLANNER = "Planer";
var SHEET_TRANSPORT = "Transport";
var HALL_FOLDER = "Plan sali";
var DAY_CACHE_SEC = 60;
var MAX_CELL_CHARS = 50000; // limit znaków jednej komórki arkusza

function weddingDay_() {
  return isWeddingDay(prop_("WEDDING_DATE"), warsawDateGas_(new Date()));
}

/** Odpowiedź dnia dla kodu wydarzenia (ta sama dla całej sali); data w kluczu — o północy nowy wpis. */
function dayCacheKey_() {
  return "day_" + warsawDateGas_(new Date());
}

function invalidateDay_() {
  CacheService.getScriptCache().remove(dayCacheKey_());
}

/** Dokument JSON z A1 zakładki albo null (brak zakładki / pusty / zepsuty). */
function readJsonDoc_(sheetName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) return null;
  try {
    return JSON.parse(String(sheet.getRange(1, 1).getValue() || "")) || null;
  } catch (err) {
    return null;
  }
}

function readHallDoc_() {
  return readJsonDoc_(SHEET_HALL);
}

/**
 * Zapis dokumentu z wersją do A1 zakładki — tylko gdy na serwerze jest wciąż wersja `incomingVersion`.
 * Zwraca null (zapisano) albo gotową odpowiedź błędu.
 */
function saveVersionedDoc_(sheetName, saved, incomingVersion, tooBigMessage) {
  var json = JSON.stringify(saved);
  if (json.length > MAX_CELL_CHARS) return fail_("invalid", tooBigMessage);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var stored = readJsonDoc_(sheetName);
    if (!hallVersionOk(stored ? stored.version : 0, incomingVersion)) return fail_("conflict");
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
    sheet.getRange(1, 1).setValue(json);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return null;
}

function adminPlannerSave_(doc) {
  var problem = validatePlannerDoc(doc);
  if (problem) return fail_("invalid", problem);
  var saved = { budget: doc.budget, items: doc.items, tasks: doc.tasks, version: doc.version + 1 };
  return saveVersionedDoc_(SHEET_PLANNER, saved, doc.version, "Planer jest za duży") || jsonOut_({ ok: true, doc: saved });
}

// ---- Transport i strona kierowcy ----

/** Transport z zakładki (stary zapis z samymi przystankami czytany jako kurs dojazdu) albo null. */
function transportDoc_() {
  return normalizeTransportDoc(readJsonDoc_(SHEET_TRANSPORT));
}

/** Kursy dla gościa (bez współrzędnych i nazwisk) z wolnymi miejscami liczonymi bez jego odpowiedzi; null — transport niezapisany. */
function guestTransport_(code) {
  var doc = transportDoc_();
  if (!doc || !Array.isArray(doc.courses)) return null;
  var limited = doc.courses.some(function (c) {
    return c.seats !== null;
  });
  var load = limited ? courseLoad(doc, adminInvitations_(), code) : {};
  return {
    courses: doc.courses.map(function (c) {
      return {
        id: c.id,
        dir: c.dir,
        time: c.time,
        seats: c.seats,
        free: c.seats === null ? null : Math.max(0, c.seats - load[c.id]),
        placeName: c.place ? c.place.name : null,
        stops: c.stops.map(function (s) {
          return { id: s.id, name: s.name, time: s.time };
        }),
      };
    }),
  };
}

/** Panel przenosi gościa na inny kurs / przystanek (albo przypisuje powrót); limitu miejsc nie egzekwuje. */
function adminBusMove_(body) {
  var code = normalizeCode_(body.code);
  var inv = code ? findInvitationBasic_(code) : null;
  if (!inv) return fail_("invalid", "Nie ma takiego zaproszenia");
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return fail_("server", "Zajęte, spróbuj ponownie");
  try {
    var moved = applyBusMove(findLatestResponse_(code), transportDoc_(), body.dir, body.course, body.stop == null ? null : body.stop);
    if (moved.error) return fail_("invalid", moved.error);
    var err = replaceCurrentResponse_(code, moved.response, inv, new Date());
    if (err) return err;
  } finally {
    lock.releaseLock();
  }
  return jsonOut_({ ok: true });
}

function adminTransportSave_(doc) {
  var problem = validateTransportDoc(doc);
  if (problem) return fail_("invalid", problem);
  var saved = { version: doc.version + 1, courses: doc.courses };
  return saveVersionedDoc_(SHEET_TRANSPORT, saved, doc.version, "Transport jest za duży") || jsonOut_({ ok: true, doc: saved });
}

/** Nowy klucz kierowcy — poprzedni link przestaje działać od razu. */
function adminDriverKeyNew_() {
  var key = generateCode(new Set(), Math.random, DJ_KEY_LENGTH);
  PropertiesService.getScriptProperties().setProperty("DRIVER_KEY", key);
  return jsonOut_({ ok: true, driverKey: key });
}

function handleDriver_(body) {
  var key = prop_("DRIVER_KEY");
  if (!key || !safeEqual(normalizeCode_(body.key), key)) return fail_("forbidden");
  return jsonOut_({ ok: true, courses: driverManifest(transportDoc_(), adminInvitations_()) });
}

/** Wszystkie nieusunięte zaproszenia jako osoby do posadzenia (z aktualnymi odpowiedziami). */
function allSeatablePeople_() {
  var latest = {};
  readAllResponses_().forEach(function (r) {
    if (r.current) latest[r.code] = r.response;
  });
  var invs = [];
  readInvitationRows_().forEach(function (row) {
    var code = normalizeCode_(row["Kod"]);
    if (!code || isDeletedRow(row)) return;
    var inv = rowToInvitation(row, null);
    inv.code = code;
    invs.push(inv);
  });
  return seatablePeople(invs, latest);
}

function handleDay_(code) {
  var isEvent = isEventCode_(code);
  var inv = isEvent ? null : findInvitationBasic_(code);
  if (!isEvent && !inv) return fail_("forbidden");
  var rateOk = checkRate_(code, "rld_", function (n) {
    return photoRateLimitOk(n, "list", isEvent);
  });
  if (!rateOk) return fail_("rate_limited");
  var cache = CacheService.getScriptCache();
  if (isEvent) {
    var hit = cache.get(dayCacheKey_());
    if (hit) return jsonOut_({ ok: true, day: JSON.parse(hit) });
  }
  var weddingDay = weddingDay_();
  var doc = readHallDoc_();
  var people = [];
  if (doc && !isEvent) {
    var latest = {};
    latest[code] = findLatestResponse_(code);
    people = seatablePeople([inv], latest);
  } else if (doc && weddingDay) {
    people = allSeatablePeople_();
  }
  var day = buildDay(doc, people, { code: code, isEvent: isEvent, weddingDay: weddingDay, jamUrl: prop_("JAM_URL") || null });
  if (isEvent) {
    var json = asciiJson(day);
    if (json.length < 100 * 1024) cache.put(dayCacheKey_(), json, DAY_CACHE_SEC);
  }
  return jsonOut_({ ok: true, day: day });
}

function handleSong_(code, body) {
  var isEvent = isEventCode_(code);
  if (!isEvent && !findInvitationBasic_(code)) return fail_("forbidden");
  if (!weddingDay_()) return fail_("forbidden");
  var rateOk = checkRate_(code, "rls_", function (n) {
    return isEvent ? photoRateLimitOk(n, "upload", true) : rateLimitOk(n);
  });
  if (!rateOk) return fail_("rate_limited");
  var problem = validateSong(body);
  if (problem) return fail_("server", problem);
  var sheet = tab_(SHEET_SONGS, SONG_HEADERS, true, "C:D");
  if (!sheet) return fail_("server", "Zajęte, spróbuj ponownie");
  // appendRow jest atomowe — bez blokady
  sheet.appendRow([new Date(), code, safeCell(String(body.from == null ? "" : body.from).trim()), safeCell(body.song.trim()), "", Utilities.getUuid()]);
  return jsonOut_({ ok: true });
}

/** Strona DJ-a: list -> wszystkie prośby w kolejności arkusza; mark -> Zagrane = TAK / puste. */
function handleDj_(body) {
  var key = prop_("DJ_KEY");
  if (!key || !safeEqual(normalizeCode_(body.key), key)) return fail_("forbidden");
  var sheet = tab_(SHEET_SONGS, SONG_HEADERS, false);
  var rows = sheet && sheet.getLastRow() >= 2 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, SONG_HEADERS.length).getValues() : [];
  if (body.op === "list") {
    var songs = [];
    rows.forEach(function (r) {
      var id = String(r[5] == null ? "" : r[5]).trim();
      if (!id) return;
      var t = r[0] instanceof Date ? r[0] : new Date(String(r[0]));
      songs.push({ id: id, song: String(r[3]), from: String(r[2]), createdAt: isNaN(t.getTime()) ? "" : t.toISOString(), played: parseFlag(r[4]) });
    });
    return jsonOut_({ ok: true, songs: songs });
  }
  if (body.op === "mark") {
    var id = typeof body.id === "string" ? body.id : "";
    for (var i = 0; id && i < rows.length; i++) {
      if (String(rows[i][5]).trim() === id) {
        sheet.getRange(i + 2, SONG_HEADERS.indexOf("Zagrane") + 1).setValues([[body.played === true ? "TAK" : ""]]);
        return jsonOut_({ ok: true });
      }
    }
  }
  return fail_("not_found");
}

function adminHallSave_(doc) {
  var problem = validateHallDoc(doc);
  if (problem) return fail_("invalid", problem);
  var saved = { hall: doc.hall, assignments: doc.assignments, version: doc.version + 1 };
  var failed = saveVersionedDoc_(SHEET_HALL, saved, doc.version, "Plan sali jest za duży");
  if (failed) return failed;
  invalidateDay_();
  return jsonOut_({ ok: true, doc: saved });
}

/** Rzut sali (JPEG) do podfolderu „Plan sali” w folderze zdjęć, udostępniony jak zdjęcia (miniatura po id). */
function adminHallImage_(base64) {
  var bytes = decodeJpeg_(base64);
  if (!bytes) return fail_("server", "Nieprawidłowy obraz (tylko JPEG do 4 MB)");
  var folder = photoFolder_();
  if (!folder) return fail_("server");
  var it = folder.getFoldersByName(HALL_FOLDER);
  var sub = it.hasNext() ? it.next() : folder.createFolder(HALL_FOLDER);
  var file = sub.createFile(Utilities.newBlob(bytes, "image/jpeg", "plan-sali-" + Date.now() + ".jpg"));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return jsonOut_({ ok: true, imageId: file.getId() });
}

function settings_() {
  return {
    jamUrl: prop_("JAM_URL") || null,
    djKey: propOnce_("DJ_KEY", function () {
      return generateCode(new Set(), Math.random, DJ_KEY_LENGTH);
    }),
    weddingDateSet: /^\d{4}-\d{2}-\d{2}$/.test(prop_("WEDDING_DATE").trim()),
  };
}

function adminSettingsSave_(jamUrl) {
  var v = validJamUrl(jamUrl);
  if (v === false) return fail_("invalid", "Link do Jamu musi zaczynać się od https://open.spotify.com/ albo https://spotify.link/");
  var props = PropertiesService.getScriptProperties();
  if (v) props.setProperty("JAM_URL", v);
  else props.deleteProperty("JAM_URL");
  invalidateDay_();
  return jsonOut_({ ok: true, settings: settings_() });
}
