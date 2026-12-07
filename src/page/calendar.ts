/**
 * „Dodaj do kalendarza”: wydarzenie ślubu z wedding.json jako link do Kalendarza Google i plik .ics (iPhone, Outlook).
 * Start = godzina ceremonii (albo przyjęcia), koniec = 4:00 następnego dnia, czas polski; bez godzin — cały dzień.
 * W opisie jest ogólny adres strony (nigdy link z kodem zaproszenia).
 */
import type { WeddingConfig } from "../config/types";
import { copy } from "../copy";
import { firstName } from "../envelope/text";
import { parseTime, warsawTime } from "./countdown";

export interface CalendarEvent {
  title: string;
  location: string;
  description: string;
  /** „2028-08-18” — dzień ślubu */
  date: string;
  allDay: boolean;
  start: Date;
  end: Date;
  /** do UID: ten sam przy każdym pobraniu, więc kalendarz może zaktualizować wpis zamiast dublować */
  host: string;
}

/** Wesele kończy się w nocy: 4:00 następnego dnia (jak ostatni kurs autobusu w przykładzie). */
const END_HOUR = 4;

export function weddingEvent(cfg: WeddingConfig, pageUrl: string): CalendarEvent {
  const c = cfg.ceremony;
  const r = cfg.reception;
  const time = parseTime(c?.time ?? null) ?? parseTime(r.time);
  const place = (p: { name: string; address: string }) => `${p.name}, ${p.address}`;
  const lines = [
    c && `${copy.page.calendar.ceremony(c.time)}: ${place(c)}`,
    `${copy.page.calendar.reception(r.time)}: ${place(r)}`,
    pageUrl && copy.page.calendar.invitation(pageUrl),
  ].filter((l): l is string => Boolean(l));
  let host = "zaproszenie";
  try {
    host = new URL(pageUrl).hostname || host;
  } catch {
    /* brak adresu — zostaje ogólny */
  }
  return {
    title: copy.page.calendar.eventTitle(firstName(cfg.couple.bride), firstName(cfg.couple.groom)),
    location: place(c ?? r),
    description: lines.join("\n"),
    date: cfg.date,
    allDay: time === null,
    start: time ? warsawTime(cfg.date, time[0], time[1]) : warsawTime(cfg.date, 0, 0),
    end: time ? warsawTime(cfg.date, END_HOUR, 0, 1) : warsawTime(cfg.date, 0, 0, 1),
    host,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 2028-08-18T13:00:00Z → „20280818T130000Z” */
function utcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/** „2028-08-18” (+ dni) → „20280818” */
function dayStamp(iso: string, plusDays = 0): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + plusDays));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`;
}

export function googleCalendarUrl(e: CalendarEvent): string {
  const dates = e.allDay ? `${dayStamp(e.date)}/${dayStamp(e.date, 1)}` : `${utcStamp(e.start)}/${utcStamp(e.end)}`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, location: e.location, details: e.description });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** Tekst w iCalendar: ukośnik, średnik, przecinek i nowa linia ucieczką (RFC 5545 §3.3.11). */
function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const utf8 = new TextEncoder();

/** Łamanie wiersza co najwyżej 75 bajtów; kontynuacja zaczyna się spacją; nie rozcina znaków UTF-8. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = utf8.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function icsText(e: CalendarEvent, now: Date): string {
  const when = e.allDay
    ? [`DTSTART;VALUE=DATE:${dayStamp(e.date)}`, `DTEND;VALUE=DATE:${dayStamp(e.date, 1)}`]
    : [`DTSTART:${utcStamp(e.start)}`, `DTEND:${utcStamp(e.end)}`];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//strona-weselna//zaproszenie//PL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:slub-${e.date}@${e.host}`,
    `DTSTAMP:${utcStamp(now)}`,
    ...when,
    `SUMMARY:${icsEscape(e.title)}`,
    `LOCATION:${icsEscape(e.location)}`,
    `DESCRIPTION:${icsEscape(e.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Link `data:` do pliku .ics — działa bez serwera (iPhone otwiera okno „Dodaj do kalendarza”). */
export function icsDataUrl(e: CalendarEvent, now: Date): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(icsText(e, now))}`;
}
