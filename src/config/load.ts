import type { Place, WeddingConfig } from "./types";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

type Obj = Record<string, unknown>;

function obj(v: unknown, path: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new ConfigError(`Pole „${path}” jest wymagane i musi być obiektem.`);
  }
  return v as Obj;
}

function str(v: unknown, path: string): string {
  if (typeof v !== "string" || v.trim() === "") {
    throw new ConfigError(`Pole „${path}” jest wymagane i musi być niepustym tekstem.`);
  }
  return v.trim();
}

function strOrNull(v: unknown, path: string): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new ConfigError(`Pole „${path}” musi być tekstem lub null.`);
  const t = v.trim();
  return t === "" ? null : t;
}

function num(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ConfigError(`Pole „${path}” musi być liczbą.`);
  }
  return v;
}

function isoDate(v: unknown, path: string): string {
  const s = str(v, path);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new ConfigError(`Pole „${path}” musi mieć format RRRR-MM-DD.`);
  }
  const [y, m, d] = s.split("-").map(Number);
  const real = new Date(Date.UTC(y, m - 1, d));
  if (real.getUTCFullYear() !== y || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) {
    throw new ConfigError(`Pole „${path}” nie jest prawdziwą datą kalendarzową (${s}).`);
  }
  return s;
}

function isoDateOrNull(v: unknown, path: string): string | null {
  const s = strOrNull(v, path);
  return s === null ? null : isoDate(s, path);
}

function arr(v: unknown, path: string): unknown[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new ConfigError(`Pole „${path}” musi być listą.`);
  return v;
}

function place(v: unknown, path: string): Place {
  const o = obj(v, path);
  return {
    name: str(o.name, `${path}.name`),
    address: str(o.address, `${path}.address`),
    time: strOrNull(o.time, `${path}.time`),
    parking: strOrNull(o.parking, `${path}.parking`),
    lat: num(o.lat, `${path}.lat`),
    lng: num(o.lng, `${path}.lng`),
  };
}

/** Adres strony: bezwzględny http(s), bez zapytania i fragmentu; końcowy „/” jest usuwany. */
function siteUrl(v: unknown): string | null {
  const s = strOrNull(v, "siteUrl");
  if (s === null) return null;
  const bad = () => new ConfigError("Pole „siteUrl” musi być pełnym adresem http(s) bez parametrów, np. „https://nataliaipiotrek.pl”.");
  let u: URL;
  try { u = new URL(s); } catch { throw bad(); }
  if ((u.protocol !== "http:" && u.protocol !== "https:") || u.search || u.hash || u.username || u.password || /[?#]/.test(s)) throw bad();
  return (u.origin + u.pathname).replace(/\/+$/, "");
}

export function loadConfig(raw: unknown): WeddingConfig {
  const r = obj(raw, "config");
  const couple = obj(r.couple, "couple");
  const bus = obj(r.bus, "bus");
  const lodging = obj(r.lodging, "lodging");
  const gifts = obj(r.gifts, "gifts");
  const gallery = obj(r.gallery, "gallery");
  const after = r.afterParty == null ? null : obj(r.afterParty, "afterParty");
  const thanks = r.thanks == null ? {} : obj(r.thanks, "thanks");

  return {
    couple: {
      bride: str(couple.bride, "couple.bride"),
      groom: str(couple.groom, "couple.groom"),
      initials: str(couple.initials, "couple.initials"),
    },
    date: isoDate(r.date, "date"),
    rsvpDeadline: isoDateOrNull(r.rsvpDeadline, "rsvpDeadline"),
    ceremony: r.ceremony == null ? null : place(r.ceremony, "ceremony"),
    reception: place(r.reception, "reception"),
    schedule: arr(r.schedule, "schedule").map((e, i) => {
      const o = obj(e, `schedule[${i}]`);
      return { time: str(o.time, `schedule[${i}].time`), label: str(o.label, `schedule[${i}].label`) };
    }),
    bus: {
      info: strOrNull(bus.info, "bus.info"),
      stops: arr(bus.stops, "bus.stops")
        .map((s, i) => strOrNull(s, `bus.stops[${i}]`))
        .filter((s): s is string => s !== null),
    },
    lodging: { info: strOrNull(lodging.info, "lodging.info") },
    gifts: { text: strOrNull(gifts.text, "gifts.text") },
    gallery: { visibleFrom: isoDateOrNull(gallery.visibleFrom, "gallery.visibleFrom") },
    afterParty: after && {
      time: strOrNull(after.time, "afterParty.time"),
      place: after.place == null ? null : place(after.place, "afterParty.place"),
      info: strOrNull(after.info, "afterParty.info"),
    },
    thanks: { text: strOrNull(thanks.text, "thanks.text") },
    contact: arr(r.contact, "contact").map((e, i) => {
      const o = obj(e, `contact[${i}]`);
      return { name: str(o.name, `contact[${i}].name`), phone: str(o.phone, `contact[${i}].phone`) };
    }),
    apiUrl: strOrNull(r.apiUrl, "apiUrl"),
    siteUrl: siteUrl(r.siteUrl),
  };
}
