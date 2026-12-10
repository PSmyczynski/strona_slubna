/**
 * Setup.js — menu „Wesele” w arkuszu: tworzenie zakładek i generowanie kodów.
 */

var INVITATION_HEADERS = ["Kod", "Na kopercie", "Osoba 1", "Osoba 2", "Osoba 3", "Osoba 4", "Osoba 5", "Osoba 6", "Osoba 7", "Osoba 8", "+1", "Autobus", "Nocleg", "Link", "Notatki", "Usunięte", "Poprawiny"];
var RESPONSE_HEADERS = ["Czas", "Kod", "Zaproszenie", "Obecni", "Nieobecni", "Osoba towarzysząca", "Autobus", "Miejsca", "Przystanek", "Nocleg", "Osoby nocleg", "Uwagi nocleg", "Uwagi", "Aktualna", "JSON", "Poprawiny", "Osoby poprawiny", "Powrót", "Miejsca powrót", "Kurs powrotny"];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Wesele")
    .addItem("Utwórz arkusze", "createSheets")
    .addItem("Generuj brakujące kody", "generateMissingCodes")
    .addItem("Uzgodnij zdjęcia z Dyskiem", "syncPhotos")
    .addSeparator()
    .addItem("Ustaw hasło panelu", "setAdminPassword")
    .addItem("Wyloguj wszystkie urządzenia", "logoutAllDevices")
    .addToUi();
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#efe6e8");
  sheet.setFrozenRows(1);
  return sheet;
}

function createSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var inv = ensureSheet_(ss, SHEET_INVITATIONS, INVITATION_HEADERS);
  var flags = SpreadsheetApp.newDataValidation().requireValueInList(["TAK", "NIE"], true).setAllowInvalid(true).build();
  inv.getRange(2, 11, 998, 3).setDataValidation(flags); // +1, Autobus, Nocleg
  inv.getRange(2, 17, 998, 1).setDataValidation(flags); // Poprawiny
  inv.setColumnWidth(2, 220);
  inv.setColumnWidth(14, 320);

  var resp = ensureSheet_(ss, SHEET_RESPONSES, RESPONSE_HEADERS);
  resp.setColumnWidth(15, 120);

  var photos = ensureSheet_(ss, SHEET_PHOTOS, PHOTO_HEADERS);
  photos.setColumnWidth(2, 260);
  photos.setColumnWidth(5, 220);

  var songs = ensureSheet_(ss, SHEET_SONGS, SONG_HEADERS);
  songs.setColumnWidth(4, 320);
  songs.getRange("C:D").setNumberFormat("@"); // „7/11” zostaje tytułem, nie datą

  var sum = ss.getSheetByName("Podsumowanie") || ss.insertSheet("Podsumowanie");
  buildSummary_(sum);

  SpreadsheetApp.getUi().alert("Gotowe. Wpisz gości w zakładce „Zaproszenia”, potem wybierz Wesele → Generuj brakujące kody.");
}

function buildSummary_(sum) {
  sum.clear();
  var R = "Odpowiedzi!";
  var cur = R + "$N$2:$N$2000";
  var names = function (col) {
    var rng = R + "$" + col + "$2:$" + col + "$2000";
    return '=SUMPRODUCT((' + cur + '="TAK")*(' + rng + '<>"")*(LEN(' + rng + ")-LEN(SUBSTITUTE(" + rng + ',",",""))+1))';
  };
  var rows = [
    ["Zaproszenia (koperty) łącznie", '=COUNTIFS(Zaproszenia!$A$2:$A$2000,"<>",Zaproszenia!$P$2:$P$2000,"")'],
    ["Osoby zaproszone (z imienia)", '=SUMPRODUCT((Zaproszenia!$P$2:$P$2000="")*(Zaproszenia!$C$2:$J$2000<>""))'],
    ["Zaproszenia z odpowiedzią", '=COUNTIF(' + cur + ',"TAK")'],
    ["Zaproszenia bez odpowiedzi", "=B1-B3"],
    ["Potwierdzone osoby (z listy)", names("D")],
    ["Osoby towarzyszące (+1)", '=COUNTIFS(' + cur + ',"TAK",' + R + '$F$2:$F$2000,"<>")'],
    ["Potwierdzeni razem", "=B5+B6"],
    ["Odmowy (osoby)", names("E")],
    ["Miejsca w autobusie — razem", '=SUMIFS(' + R + '$H$2:$H$2000,' + cur + ',"TAK",' + R + '$G$2:$G$2000,"TAK")'],
    ["Osoby na nocleg", '=SUMIFS(' + R + '$K$2:$K$2000,' + cur + ',"TAK",' + R + '$J$2:$J$2000,"TAK")'],
    ["Osoby na poprawiny", '=SUMIFS(' + R + '$Q$2:$Q$2000,' + cur + ',"TAK",' + R + '$P$2:$P$2000,"TAK")'],
  ];
  sum.getRange(1, 1, rows.length, 2).setFormulas(rows);
  sum.getRange("D1:E1").setValues([["Przystanek", "Miejsca"]]).setFontWeight("bold");
  sum.getRange("D2").setFormula(
    '=IFERROR(QUERY(' + R + "A2:O2000,\"select I, sum(H) where N='TAK' and G='TAK' and I<>'' group by I\",0),\"brak\")"
  );
  sum.getRange("G1").setValue("Bez aktualnej odpowiedzi (na kopercie)").setFontWeight("bold");
  sum.getRange("G2").setFormula(
    '=IFERROR(ARRAYFORMULA(FILTER(Zaproszenia!$B$2:$B$2000,Zaproszenia!$A$2:$A$2000<>"",Zaproszenia!$P$2:$P$2000="",COUNTIFS(' +
      R + '$B$2:$B$2000,Zaproszenia!$A$2:$A$2000,' + cur + ',"TAK")=0)),"— wszyscy odpowiedzieli —")'
  );
  sum.getRange("A1:A11").setFontWeight("bold");
  sum.setColumnWidth(1, 260);
  sum.setColumnWidth(4, 160);
  sum.setColumnWidth(7, 280);
}

function generateMissingCodes() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_INVITATIONS);
  var ui = SpreadsheetApp.getUi();
  if (!sheet) return ui.alert("Najpierw wybierz Wesele → Utwórz arkusze.");
  var siteUrl = prop_("SITE_URL").replace(/\/+$/, "");
  if (!siteUrl) return ui.alert("Ustaw właściwość skryptu SITE_URL (patrz README).");
  var last = sheet.getLastRow();
  if (last < 2) return ui.alert("Brak zaproszeń.");

  var range = sheet.getRange(2, 1, last - 1, 14);
  var data = range.getValues();
  var existing = new Set();
  data.forEach(function (r) {
    if (r[0]) existing.add(normalizeCode_(r[0]));
  });
  var added = 0;
  var codes = [];
  var links = [];
  data.forEach(function (r, i) {
    var code = normalizeCode_(r[0]);
    var hasGuest = r.slice(2, 10).some(function (c) {
      return String(c).trim() !== "";
    });
    if (!code && hasGuest) {
      code = generateCode(existing, Math.random);
      existing.add(code);
      added++;
    }
    codes.push([code]);
    var rowNo = i + 2;
    links.push([code ? linkFormula(siteUrl, "A", rowNo) : ""]);
  });
  sheet.getRange(2, 1, codes.length, 1).setValues(codes);
  sheet.getRange(2, 14, links.length, 1).setFormulas(links);
  ui.alert("Dodano kodów: " + added + ". Linki w kolumnie „Link” są gotowe.");
}

/** Zdjęcia z kosza na Dysku znikają z galerii, a pliki wrzucone ręcznie do folderu pojawiają się w niej. */
function syncPhotos() {
  var ui = SpreadsheetApp.getUi();
  try {
    var r = syncPhotoIndex_();
    ui.alert("Gotowe. Ukryte (kosz na Dysku): " + r.hidden + ". Dopisane z Dysku: " + r.added + ".");
  } catch (err) {
    ui.alert(String(err && err.message ? err.message : err));
  }
}

// ---- Panel administratora: hasło i sesje ----

function newSecret_() {
  return Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
}

/** Ustawia hasło panelu. W arkuszu i właściwościach ląduje tylko sól + skrót; hasło nie jest nigdzie zapisywane. */
function setAdminPassword() {
  var ui = SpreadsheetApp.getUi();
  var first = ui.prompt("Hasło panelu", "Wpisz nowe hasło (min. " + MIN_ADMIN_PASSWORD + " znaków):", ui.ButtonSet.OK_CANCEL);
  if (first.getSelectedButton() !== ui.Button.OK) return;
  var pw = first.getResponseText(); // bez trim — tak samo jak przy logowaniu
  var problem = validateAdminPassword(pw);
  if (problem) return ui.alert(problem + ". Nic nie zmieniono.");
  var second = ui.prompt("Hasło panelu", "Powtórz hasło:", ui.ButtonSet.OK_CANCEL);
  if (second.getSelectedButton() !== ui.Button.OK) return;
  if (second.getResponseText() !== pw) return ui.alert("Hasła się różnią. Nic nie zmieniono.");
  var salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({
    ADMIN_PASSWORD_SALT: salt,
    ADMIN_PASSWORD_HASH: hashPassword(pw, salt, sha256Hex_),
    ADMIN_TOKEN_SECRET: newSecret_(),
  });
  ui.alert("Hasło panelu ustawione. Wszystkie dotychczasowe sesje zostały wylogowane.");
}

/** Nowy sekret tokenów = wszystkie zalogowane urządzenia tracą dostęp. */
function logoutAllDevices() {
  PropertiesService.getScriptProperties().setProperty("ADMIN_TOKEN_SECRET", newSecret_());
  SpreadsheetApp.getUi().alert("Wylogowano wszystkie urządzenia.");
}
