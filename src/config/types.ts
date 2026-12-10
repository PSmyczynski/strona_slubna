export interface Place {
  name: string;
  address: string;
  time: string | null;
  /** np. „Bezpłatny parking przy sali”; loader zawsze ustawia (null = brak) */
  parking?: string | null;
  lat: number;
  lng: number;
}

/** Poprawiny (dzień po weselu) — tylko dla zaproszeń z flagą „Poprawiny”. */
export interface AfterParty {
  time: string | null;
  /** null = ta sama sala co przyjęcie */
  place: Place | null;
  info: string | null;
}

export interface WeddingConfig {
  couple: { bride: string; groom: string; initials: string };
  /** ISO "2028-08-18" */
  date: string;
  rsvpDeadline: string | null;
  ceremony: Place | null;
  reception: Place;
  schedule: { time: string; label: string }[];
  bus: { info: string | null; stops: string[] };
  lodging: { info: string | null };
  gifts: { text: string | null };
  gallery: { visibleFrom: string | null };
  /** loader zawsze ustawia (null = brak sekcji i pytania w RSVP) */
  afterParty?: AfterParty | null;
  /** podziękowania po weselu; text null = domyślny tekst z copy */
  thanks?: { text: string | null };
  contact: { name: string; phone: string }[];
  apiUrl: string | null;
  /** Publiczny adres strony (bez końcowego /); musi być równy Script Property SITE_URL. null = origin bieżącej strony. */
  siteUrl: string | null;
}
