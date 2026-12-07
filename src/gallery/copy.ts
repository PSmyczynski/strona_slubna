/** Teksty galerii zdjęć dla gości (Task 6 re-eksportuje je w src/copy.ts). */
export const galleryCopy = {
  kicker: "Galeria",
  title: "Wasze zdjęcia",
  lead: "Zrobiliście nam piękne chwile? Dodajcie je tutaj — wszyscy zobaczymy je od razu.",
  addButton: "Dodaj zdjęcia",
  authorLabel: "Podpisz się (opcjonalnie)",
  authorPlaceholder: "np. Kasia ze stolika 5",
  empty: "Na razie nie ma tu żadnych zdjęć — dodajcie pierwsze!",
  loading: "Wczytujemy zdjęcia…",
  loadError: "Nie możemy teraz wczytać zdjęć — spróbuj za chwilę",
  retry: "Spróbuj ponownie",
  uploading: (current: number, total: number) => `Wysyłanie ${current} z ${total}…`,
  uploaded: (n: number) => (n === 1 ? "Dodano zdjęcie. Dziękujemy!" : `Dodano zdjęcia: ${n}. Dziękujemy!`),
  failed: (names: string[]) => `Nie udało się dodać: ${names.join(", ")}`,
  unsupported:
    "Ten format zdjęcia nie jest obsługiwany (np. HEIC) — wybierz zdjęcie w formacie JPEG lub PNG.",
  photoAlt: (author: string) => (author ? `Zdjęcie od: ${author}` : "Zdjęcie z wesela"),
  fromAuthor: (author: string) => `Od: ${author}`,
  close: "Zamknij",
  lightboxLabel: "Powiększone zdjęcie",
} as const;
