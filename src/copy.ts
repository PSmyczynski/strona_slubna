/** Teksty dla gości (poza wedding.json): strona, RSVP, koperta; teksty galerii w src/gallery/copy.ts (re-eksport niżej). */
export { galleryCopy } from "./gallery/copy";

import { plural } from "./lib/plural";

export const copy = {
  publicRsvp: "Potwierdź obecność, skanując kod QR z zaproszenia lub otwierając link, który od nas dostałeś",
  unknownCode: "Nie znaleźliśmy zaproszenia — sprawdź link lub skontaktuj się z nami",
  apiDown: "Nie możemy teraz wczytać zaproszenia — spróbuj za chwilę",
  sendFailed: "Nie udało się wysłać — spróbuj ponownie",
  sendRejected: "Nie możemy teraz zapisać odpowiedzi — spróbuj za chwilę albo skontaktuj się z nami",
  rsvp: {
    title: "Potwierdźcie obecność",
    titleSingle: "Potwierdź obecność",
    lead: "Odpowiedzcie, proszę, za siebie i za osobę towarzyszącą.",
    leadSingle: "Daj nam znać, czy będziesz z nami.",
    until: (date: string) => `DO ${date}`,
    yes: "Z radością przyjdę",
    no: "Niestety nie dam rady",
    companionCheck: "Przychodzę z osobą towarzyszącą",
    companionName: "Imię i nazwisko osoby towarzyszącej",
    busQuestion: "Pojedziecie autobusem?",
    busQuestionSingle: "Pojedziesz autobusem?",
    lodgingQuestion: "Potrzebujecie noclegu?",
    lodgingQuestionSingle: "Potrzebujesz noclegu?",
    yesShort: "Tak",
    noBus: "Nie, dojedziemy sami",
    noBusSingle: "Nie, dojadę sam(a)",
    noLodging: "Nie",
    seats: "Ile miejsc w autobusie?",
    stop: "Z którego przystanku?",
    stopPlaceholder: "Wybierz przystanek",
    lodgingPersons: "Dla ilu osób nocleg?",
    lodgingNotes: "Uwagi do noclegu",
    notes: "Uwagi",
    notesPlaceholder: "Pytania, uwagi, życzenia…",
    send: "WYŚLIJ",
    sending: "WYSYŁAM…",
    errAttendance: (name: string) => `Zaznacz, czy ${name} będzie`,
    errCompanion: "Wpisz imię osoby towarzyszącej",
    errBus: "Zaznacz, czy skorzystacie z autobusu",
    errSeats: "Wybierz liczbę miejsc",
    errStop: "Wybierz przystanek",
    errLodging: "Zaznacz, czy potrzebujecie noclegu",
    errPersons: "Wybierz liczbę osób",
    errTooLong: "Za długi tekst",
    fixErrors: "Popraw zaznaczone pola",
    thanksTitle: "Dziękujemy!",
    thanksLead: "Twoja odpowiedź dotarła do nas. Oto podsumowanie:",
    change: "Zmień odpowiedź",
    present: (name: string) => `${name} — będzie`,
    absent: (name: string) => `${name} — nie będzie`,
    companionSummary: (name: string) => `Osoba towarzysząca: ${name}`,
    busSummary: (seats: number, stop: string | null) =>
      `Autobus: ${seats} ${plural(seats, "miejsce", "miejsca", "miejsc")}${stop ? `, ${stop}` : ""}`,
    busNo: "Autobus: nie",
    lodgingSummary: (n: number) => `Nocleg: ${n} ${plural(n, "osoba", "osoby", "osób")}`,
    lodgingNo: "Nocleg: nie",
    closedTitle: "Termin minął",
    closedLead: "Termin potwierdzania obecności już minął. Jeśli chcesz coś zmienić lub dodać, skontaktuj się z nami:",
  },
  envelope: {
    /** etykieta pieczęci (przycisk otwierający) */
    open: "Otwórz zaproszenie",
    /** napis na kopercie pod powitaniem (wielkie litery nadaje CSS) */
    hint: "Otwórz zaproszenie",
    dialogLabel: (initials: string) => `Zaproszenie w kopercie — ${initials}`,
    skip: "Pomiń",
    /** powitanie na kopercie przy wejściu ogólnym (bez kodu zaproszenia) */
    publicGreeting: { script: "Zapraszamy", caps: "NA NASZ ŚLUB" },
  },
  /** Strona z informacjami (Task 6). Wielkie litery w nagłówkach drobnych nadaje CSS. */
  page: {
    /** chwila oczekiwania na zaproszenie z API (zanim pojawi się koperta) */
    opening: "Otwieramy zaproszenie…",
    hero: {
      caps: "Zapraszamy na nasz ślub",
      region: "pod Wrocławiem",
      /** linia odręczna przy wejściu ogólnym (osobiste: nazwa z koperty, np. „Kochani Anna i Tomek”) */
      greetPublic: "Drodzy Goście",
      textPlural: "bardzo chcemy, żebyście byli z nami tego dnia.",
      textSingle: "bardzo chcemy spędzić ten dzień razem z Tobą.",
      cue: "Przewiń",
    },
    event: {
      caps: "Dziękujemy, że jesteście z nami",
    },
    maps: "Jak dojechać",
    mapsLabel: (place: string) => `Jak dojechać: ${place} (Mapy Google, nowa karta)`,
    ceremony: { title: "Ceremonia" },
    reception: { title: "Przyjęcie", from: (time: string) => `od ${time}` },
    countdown: {
      title: "Do ślubu zostało",
      label: "Czas do ślubu",
      days: (n: number) => plural(n, "dzień", "dni", "dni"),
      hours: "godz",
      minutes: "min",
      seconds: "sek",
      script: "Nie możemy się Was doczekać",
    },
    schedule: { title: "Plan dnia" },
    bus: { title: "Autobus", stops: "Przystanki" },
    lodging: { title: "Nocleg" },
    rsvpLoading: "Wczytujemy zaproszenie…",
    retry: "Spróbuj ponownie",
    gifts: { title: "Prezenty" },
    contact: {
      title: "Masz pytanie?",
      lead: "Zadzwoń albo napisz do nas — chętnie pomożemy z dojazdem i noclegiem.",
    },
    months: [
      "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
      "lipca", "sierpnia", "września", "października", "listopada", "grudnia",
    ],
    weekdays: ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"],
  },
} as const;

export type Copy = typeof copy;
