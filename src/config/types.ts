export interface Place {
  name: string;
  address: string;
  time: string | null;
  /** np. „Bezpłatny parking przy sali”; loader zawsze ustawia (null = brak) */
  parking?: string | null;
  lat: number;
  lng: number;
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
  contact: { name: string; phone: string }[];
  apiUrl: string | null;
  /** Publiczny adres strony (bez końcowego /); musi być równy Script Property SITE_URL. null = origin bieżącej strony. */
  siteUrl: string | null;
}
