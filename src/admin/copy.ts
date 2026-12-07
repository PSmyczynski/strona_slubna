// Wszystkie teksty panelu (po polsku).
import { AdminError } from "./types";

import { plural } from "../lib/plural";
export { plural };
export const nInvitations = (n: number) => `${n} ${plural(n, "zaproszenie", "zaproszenia", "zaproszeń")}`;
export const nPersons = (n: number) => `${n} ${plural(n, "osoba", "osoby", "osób")}`;
export const nSeats = (n: number) => `${n} ${plural(n, "miejsce", "miejsca", "miejsc")}`;

export const t = {
  brand: "Natalia & Piotr · panel",
  notConnected: "Panel nie jest jeszcze połączony z arkuszem — wpiszcie adres Apps Script (apiUrl) w wedding.json i opublikujcie stronę.",
  login: {
    heading: "Panel administratora",
    password: "Hasło",
    submit: "Zaloguj",
    busy: "Logowanie…",
  },
  errors: {
    unauthorized: "Sesja wygasła lub hasło jest nieprawidłowe — zaloguj się ponownie.",
    loginUnauthorized: "Nieprawidłowe hasło",
    rate_limited: "Za dużo prób — spróbuj za kwadrans",
    invalid: "Sprawdź dane i spróbuj ponownie.",
    network: "Brak połączenia — sprawdź internet i spróbuj ponownie",
    server: "Spróbuj ponownie za chwilę",
    not_found: "To zaproszenie już nie istnieje — odśwież listę",
  },
  nav: { summary: "Podsumowanie", guests: "Goście", responses: "Odpowiedzi", report: "Raport", logout: "Wyloguj", label: "Widoki panelu" },
  loading: "Wczytywanie…",
  retry: "Spróbuj ponownie",
  loadError: "Nie udało się wczytać danych.",
  refreshFailed: "Nie udało się odświeżyć listy — wyświetlane dane mogą być nieaktualne.",
  refresh: "Odśwież",
  linkLabel: "Link",
  summary: {
    tiles: {
      invitations: "Zaproszenia",
      invited: "Zaproszone osoby",
      attending: "Będą (z osobami towarzyszącymi)",
      declined: "Nie będą",
      pending: "Bez odpowiedzi (osoby)",
      undeclared: "Bez deklaracji (osoby)",
      bus: "Miejsca w autobusie",
      lodging: "Osoby na nocleg",
    },
    pendingHeading: "Bez odpowiedzi",
    busHeading: "Autobus wg przystanków",
    lodgingHeading: "Nocleg",
    remarksHeading: "Uwagi od gości",
    none: "Brak.",
    plusOneIn: (n: number) => `w tym +1: ${n}`,
    generated: (s: string) => `Stan na ${s}`,
    lastResponse: (s: string | null) => (s ? `Ostatnia odpowiedź: ${s}` : "Brak odpowiedzi"),
    attendingDetail: (a: number, c: number) => (c ? `${a} + ${c} os. tow.` : `${a}`),
  },
  guests: {
    search: "Szukaj (nazwa lub imię)",
    filterLabel: "Filtr",
    filters: { all: "Wszyscy", pending: "Bez odpowiedzi", yes: "Będą", no: "Nie będą" },
    add: "+ Dodaj",
    empty: "Brak zaproszeń pasujących do wyszukiwania.",
    persons: (n: number) => `${n} os.`,
    badges: { plusOne: "+1", bus: "BUS", lodging: "NOC" },
    status: { pending: "Bez odpowiedzi", yes: "Będą", no: "Nie będą" },
    actions: { edit: "Edytuj", copy: "Kopiuj link", qr: "QR", history: "Historia", remove: "Usuń" },
    zipAll: "Pobierz wszystkie QR (ZIP)",
    tableQr: "QR na stoły",
    tableQrTitle: "QR na stoły (galeria zdjęć)",
    qrError: "Nie udało się utworzyć kodu QR.",
    zipDone: (n: number) => `Pobrano ${nInvitations(n)} w pliku ZIP`,
    copiedLocal: "Link skopiowany — działa tylko na tym komputerze. Ustaw adres strony (siteUrl).",
    copyLocalWarning: "Ten link działa tylko na tym komputerze — ustaw adres strony",
    copied: "Link skopiowany",
    copyManual: "Zaznacz link i skopiuj go ręcznie:",
    confirmDelete: (name: string) => `Usunąć zaproszenie „${name}”? Link przestanie działać.`,
    deleted: "Zaproszenie usunięte",
    saved: "Zapisano",
    count: (shown: number, all: number) => (shown === all ? nInvitations(all) : `${shown} z ${nInvitations(all)}`),
  },
  form: {
    addTitle: "Nowe zaproszenie",
    editTitle: "Edycja zaproszenia",
    envelopeName: "Nazwa na kopercie",
    envelopeHint: "np. „Kochani Anna i Tomek”",
    persons: "Osoby",
    person: (n: number) => `Osoba ${n}`,
    remove: "Usuń",
    removePerson: (n: number) => `Usuń osobę ${n}`,
    addPerson: "+ Dodaj osobę",
    maxPersons: "Maksymalnie 8 osób.",
    slotReuse:
      "To miejsce miało odpowiedź poprzedniej osoby. Poproś nową osobę o ponowne wysłanie odpowiedzi (RSVP).",
    plusOne: "Osoba towarzysząca (+1)",
    bus: "Autobus dla tego zaproszenia",
    lodging: "Nocleg dla tego zaproszenia",
    notes: "Notatki (tylko dla nas)",
    save: "Zapisz",
    saving: "Zapisywanie…",
    cancel: "Anuluj",
    warning:
      "To zaproszenie ma już odpowiedź. Odpowiedź zostanie zachowana — po zmianie osób sprawdź, czy obecność jest nadal właściwa.",
    errName: "Podaj nazwę na kopercie.",
    errPersons: "Dodaj co najmniej jedną osobę.",
    code: (c: string) => `Kod: ${c}`,
  },
  responses: {
    heading: "Odpowiedzi (najnowsze na górze)",
    empty: "Nikt jeszcze nie odpowiedział.",
    attending: "Będzie",
    notAttending: "Nie będzie",
    unknown: "brak informacji",
    companion: "Osoba towarzysząca",
    bus: (seats: number, stop: string) => `Autobus: ${seats}, przystanek: ${stop}`,
    noBus: "Autobus: nie",
    lodging: (p: number) => `Nocleg: ${p}`,
    noLodging: "Nocleg: nie",
    notes: "Uwagi",
    historyTitle: (name: string) => `Historia odpowiedzi — ${name}`,
    historyEmpty: "Brak odpowiedzi.",
    current: "(aktualna)",
  },
  qr: {
    title: (name: string) => `Kod QR — ${name}`,
    alt: "Kod QR do zeskanowania telefonem",
    localBlocked: "Ustaw adres strony (siteUrl), zanim wydrukujesz kody",
    badEventCode: "Kod wydarzenia (EVENT_CODE) w Script Properties musi mieć 8–20 znaków: tylko litery A–Z i cyfry. Strona nie przyjmie obecnego kodu — popraw go, zanim wydrukujesz QR.",
    svg: "Pobierz SVG (do druku)",
    png: "Pobierz PNG",
    downloaded: "Plik pobrany",
  },
  report: {
    heading: (couple: string, date: string, at: string) => `${couple} · ${date} · stan na ${at}`,
    print: "Drukuj / Zapisz jako PDF",
    csv: "Pobierz Excel (CSV)",
    csvDone: "Plik CSV pobrany",
    csvLocal: "Adres strony jest lokalny — w pliku CSV kolumna „Link” będzie pusta. Ustaw adres strony (siteUrl).",
    actionError: "Nie udało się wykonać operacji — spróbuj ponownie.",
    attendingHeading: "Będą",
    declinedHeading: "Nie będą",
    pendingHeading: "Bez odpowiedzi",
    busHeading: "Autobus wg przystanków",
    lodgingHeading: "Nocleg",
    remarksHeading: "Uwagi gości",
    total: (s: string) => `Razem: ${s}`,
    companionOf: (name: string) => `os. tow.: ${name}`,
    undeclaredHeading: "Bez deklaracji",
    pendingNote: (n: string) => `Bez odpowiedzi: ${n}`,
    undeclaredNote: (n: string) => `Bez deklaracji (dopisani po odpowiedzi): ${n}`,
  },
  close: "Zamknij",
  confirm: "Usuń",
  unauthorizedNotice: "Sesja wygasła — zaloguj się ponownie.",
} as const;

/** Jedyne miejsce, które zamienia błąd na tekst dla użytkownika. Surowych kodów (network, HTTP 502…) nie pokazujemy. */
export function adminErrorText(e: unknown, opts: { login?: boolean } = {}): string {
  if (!(e instanceof AdminError)) return t.errors.server;
  switch (e.kind) {
    case "invalid":
      return e.message && e.message !== "invalid" ? e.message : t.errors.invalid;
    case "unauthorized":
      return opts.login ? t.errors.loginUnauthorized : t.errors.unauthorized;
    case "rate_limited": return t.errors.rate_limited;
    case "network": return t.errors.network;
    case "not_found": return t.errors.not_found;
    default: return t.errors.server;
  }
}
