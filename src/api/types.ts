import type { BusChoice, Dir } from "../lib/courses";

export interface RsvpResponse {
  attendance: Record<string, boolean>;
  companion: string | null;
  /** dojazd; przy kursach z panelu course/stop to id, w starszych odpowiedziach stop to nazwa przystanku */
  bus: BusChoice | null;
  /** powrót (tylko gdy w panelu są kursy powrotu); brak = gość nie odpowiadał o powrót */
  busBack?: BusChoice | null;
  lodging: { wanted: boolean; persons: number; notes: string } | null;
  notes: string;
  /**
   * poprawiny — tylko gdy zaproszenie ma flagę `afterParty`. who: odpowiedź każdej osoby (p1…p8, "+1" = osoba
   * towarzysząca); persons = liczba true w who, wanted = persons > 0 (zgodność z panelem, CSV i arkuszem).
   */
  afterParty?: { wanted: boolean; persons: number; who?: Record<string, boolean> } | null;
  submittedAt?: string;
  /** "panel" — odpowiedź dopisana przez przeniesienie gościa w panelu (Transport) */
  movedBy?: string;
}

/** Przystanek dla gościa (z zakładki Transport w panelu). */
export interface StopOption {
  name: string;
  time: string | null;
}

/** Kurs dla gościa (z panelu): bez współrzędnych; free — wolne miejsca bez tej koperty, null = bez limitu. */
export interface GuestCourse {
  id: string;
  dir: Dir;
  time: string | null;
  seats: number | null;
  free: number | null;
  /** cel dojazdu / start powrotu; null = z wedding.json */
  placeName: string | null;
  stops: (StopOption & { id: string })[];
}

/** „14:00 — Wrocław” albo sama nazwa. */
export const stopLabel = (s: StopOption): string => (s.time ? `${s.time} — ${s.name}` : s.name);

export interface Invitation {
  code: string;
  envelopeName: string;
  people: { id: string; name: string }[];
  plusOne: boolean;
  bus: boolean;
  lodging: boolean;
  /** zaproszenie na poprawiny (flaga „Poprawiny” w panelu) */
  afterParty?: boolean;
  response: RsvpResponse | null;
  /** kursy z panelu; null/brak = transport jeszcze niezapisany — strona bierze przystanki z configu */
  transport?: { courses: GuestCourse[] } | null;
}

export interface Photo {
  id: string;
  thumbUrl: string;
  fullUrl: string;
  /** link do pobrania oryginału */
  downloadUrl: string;
  author: string;
  createdAt: string;
  /** tylko w odpowiedzi na wysyłkę: pozwala usunąć zdjęcie z tego urządzenia */
  deleteToken?: string;
}

/** Stół na planie sali: x, y — środek (ułamki szerokości/wysokości rzutu); size — średnica / długość (ułamek szerokości). */
export interface Table {
  id: string;
  label: string;
  shape: "round" | "rect";
  x: number;
  y: number;
  size: number;
  /** prostokątny obrócony o 90° */
  rotated: boolean;
  seats: number;
}

/** Znacznik na planie sali (wejścia, DJ, bar…): x, y — ułamki szerokości/wysokości rzutu. */
export interface HallMarker {
  id: string;
  kind: "main" | "side" | "dj" | "bar" | "other";
  /** napis na planie; dla "other" wymagany, dla pozostałych pusty = domyślny z copy */
  label: string;
  x: number;
  y: number;
}

export interface Hall {
  /** rzut sali na Dysku; null = sam schemat stołów */
  imageId: string | null;
  /** szerokość / wysokość rzutu */
  aspect: number;
  tables: Table[];
  /** brak = [] (plany zapisane przed dodaniem znaczników) */
  markers?: HallMarker[];
}

/** Krzesło: seat liczone od 0 (gościom pokazujemy seat + 1). */
export interface SeatRef {
  table: string;
  seat: number;
}

export interface Seat extends SeatRef {
  name: string;
  tableLabel: string;
}

/** Dane dnia wesela/poprawin (GET ?action=day). */
export interface DayInfo {
  hall: Hall | null;
  /** kod osobisty: miejsca osób z zaproszenia; kod wydarzenia: [] */
  mine: Seat[];
  /** tylko kod wydarzenia i tylko w dniu wesela: wszyscy posadzeni (wyszukiwarka); inaczej null */
  directory: Seat[] | null;
  jamUrl: string | null;
}

export interface Api {
  getInvitation(code: string): Promise<Invitation | null>;
  submitRsvp(code: string, r: RsvpResponse): Promise<{ ok: true; submittedAt: string }>;
  listPhotos(code: string): Promise<Photo[]>;
  uploadPhoto(
    code: string,
    file: { base64: string; mime: "image/jpeg"; author: string },
  ): Promise<Photo>;
  /** usuwa zdjęcie wysłane z tego urządzenia (token z uploadPhoto); już usunięte = sukces */
  deletePhoto(code: string, id: string, token: string): Promise<void>;
  getDay(code: string): Promise<DayInfo>;
  /** prośba o piosenkę dla DJ-a (serwer przyjmuje tylko w dniu wesela) */
  requestSong(code: string, s: { song: string; from: string }): Promise<void>;
}

export type ApiErrorKind = "network" | "server" | "deadline" | "forbidden";

export class ApiError extends Error {
  kind: ApiErrorKind;
  constructor(kind: ApiErrorKind, message?: string) {
    super(message ?? kind);
    this.name = "ApiError";
    this.kind = kind;
  }
}
