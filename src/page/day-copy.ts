/** Teksty modułów dnia wesela i poprawin: miejsce przy stole, plan sali, piosenki, Spotify Jam. */
export const dayCopy = {
  loading: "Wczytujemy…",
  retry: "Spróbuj ponownie",
  seat: {
    kicker: "Przy stole",
    title: "Twoje miejsce",
    searchTitle: "Znajdź swoje miejsce",
    noSeat: "Miejsca podamy na sali",
    loadError: "Nie możemy teraz wczytać miejsc — spróbuj za chwilę",
    searchLabel: "Imię lub nazwisko",
    searchPlaceholder: "np. Kowalska",
    noHits: "Nikogo takiego nie znaleźliśmy — spróbuj wpisać inaczej",
    /** stół „5” → „Stół 5”; stół z nazwą („Para Młoda”) zostaje nazwą */
    place: (tableLabel: string, seat: number) =>
      `${/^\d+$/.test(tableLabel) ? `Stół ${tableLabel}` : tableLabel} · krzesło ${seat + 1}`,
  },
  hall: {
    label: "Plan sali",
    zoom: "Powiększ plan sali",
    close: "Zamknij",
    zoomIn: "Przybliż",
    zoomOut: "Oddal",
    /** napisy znaczników bez własnej nazwy */
    markers: { main: "Wejście główne", side: "Wejście boczne", dj: "DJ", bar: "Bar", other: "" },
  },
  songs: {
    kicker: "Dla DJ-a",
    title: "Zamów piosenkę",
    lead: "Napisz, co chcesz usłyszeć — przekażemy DJ-owi.",
    songLabel: "Utwór i wykonawca",
    songPlaceholder: "np. Dancing Queen — ABBA",
    fromLabel: "Od kogo (opcjonalnie)",
    send: "Wyślij",
    sending: "Wysyłamy…",
    sent: "Przekazane DJ-owi",
    empty: "Wpisz utwór i wykonawcę",
    forbidden: "Prośby o piosenki przyjmujemy tylko w dniu wesela",
    failed: "Nie udało się wysłać — spróbuj ponownie",
  },
  jam: {
    button: "Dołącz do muzyki w Spotify",
    how: "Otworzy się aplikacja Spotify — dodawajcie swoje utwory do wspólnej kolejki.",
    none: "Link do wspólnej muzyki pojawi się tutaj",
    loadError: "Nie możemy teraz wczytać linku do muzyki — spróbuj za chwilę",
  },
} as const;
