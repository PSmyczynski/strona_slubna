import type { Course, Dir, TransportDoc } from "../lib/courses";
import type { Hall, RsvpResponse, SeatRef } from "../api/types";

export interface AdminInvitationInput {
  code?: string;
  envelopeName: string;
  /** 8 stałych slotów (p1…p8); "" = pusty. Panel nigdy nie przesuwa osób między slotami. */
  slots: string[];
  plusOne: boolean;
  bus: boolean;
  lodging: boolean;
  /** zaproszenie na poprawiny */
  afterParty?: boolean;
  notes: string;
}

export interface AdminInvitation extends Omit<AdminInvitationInput, "code"> {
  code: string;
  response: RsvpResponse | null;
  respondedAt: string | null;
}

export type AdminErrorKind = "unauthorized" | "rate_limited" | "invalid" | "network" | "server" | "not_found" | "conflict";

export class AdminError extends Error {
  kind: AdminErrorKind;
  constructor(kind: AdminErrorKind, message?: string) {
    super(message ?? kind);
    this.name = "AdminError";
    this.kind = kind;
  }
}

export interface HistoryEntry {
  submittedAt: string;
  response: RsvpResponse;
}

/** Plan sali z rozsadzeniem; klucz przypisania `${kod}:${p1…p8 | "+1"}`. version rośnie przy każdym zapisie. */
export interface HallDoc {
  hall: Hall;
  assignments: Record<string, SeatRef>;
  version: number;
}

export interface AdminSettings {
  jamUrl: string | null;
  /** klucz strony DJ-a (`/dj/?k=…`) */
  djKey: string;
  /** czy w Script Properties jest WEDDING_DATE (bez niej wyszukiwarka i piosenki nie działają) */
  weddingDateSet: boolean;
}

/** Planer: kwoty w groszach, daty "YYYY-MM-DD". */
export type PlannerPricing = "fixed" | "perGuest" | "perAfterParty";
export interface PlannerPayment { amount: number; due: string | null; paid: boolean }
export interface PlannerItem {
  id: string;
  category: string;
  name: string;
  vendor: string;
  note: string;
  pricing: PlannerPricing;
  /** kwota stała albo cena za osobę */
  amount: number;
  payments: PlannerPayment[];
}
export interface PlannerTask { id: string; title: string; due: string | null; who: string; done: boolean }
export interface PlannerDoc { budget: number | null; items: PlannerItem[]; tasks: PlannerTask[]; version: number }

export interface AdminApi {
  login(password: string): Promise<{ token: string; expiresAt: number }>;
  list(token: string): Promise<{ invitations: AdminInvitation[]; eventCode: string | null; generatedAt: string }>;
  save(token: string, input: AdminInvitationInput): Promise<AdminInvitation>;
  remove(token: string, code: string): Promise<void>;
  history(token: string, code: string): Promise<HistoryEntry[]>;
  hallGet(token: string): Promise<HallDoc>;
  /** inna wersja na serwerze → AdminError("conflict") */
  hallSave(token: string, doc: HallDoc): Promise<HallDoc>;
  /** JPEG (base64 bez nagłówka data:) → plik rzutu na Dysku */
  hallImage(token: string, base64: string): Promise<{ imageId: string }>;
  settingsGet(token: string): Promise<AdminSettings>;
  settingsSave(token: string, s: { jamUrl: string | null }): Promise<AdminSettings>;
  plannerGet(token: string): Promise<PlannerDoc>;
  /** inna wersja na serwerze → AdminError("conflict") */
  plannerSave(token: string, doc: PlannerDoc): Promise<PlannerDoc>;
  /** doc.courses === null — transport jeszcze niezapisany; driverKey null — link kierowcy jeszcze nie utworzony */
  transportGet(token: string): Promise<{ doc: TransportDoc; driverKey: string | null }>;
  /** inna wersja na serwerze → AdminError("conflict") */
  transportSave(token: string, doc: { version: number; courses: Course[] }): Promise<TransportDoc>;
  /** przeniesienie gościa na kurs / przystanek (nowa bieżąca odpowiedź); błąd → AdminError("invalid", komunikat) */
  busMove(token: string, m: BusMove): Promise<void>;
  /** nowy klucz kierowcy — poprzedni link przestaje działać */
  driverKeyNew(token: string): Promise<string>;
}

/** Transport: kursy dojazdu i powrotu (model w src/lib/courses.ts, lustro apps-script/Logic.js). */
export type { Course, CourseStop as TransportStop, TransportDoc } from "../lib/courses";

export interface BusMove {
  code: string;
  dir: Dir;
  course: string;
  stop: string | null;
}
