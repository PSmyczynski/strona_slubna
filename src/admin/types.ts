import type { RsvpResponse } from "../api/types";

export interface AdminInvitationInput {
  code?: string;
  envelopeName: string;
  /** 8 stałych slotów (p1…p8); "" = pusty. Panel nigdy nie przesuwa osób między slotami. */
  slots: string[];
  plusOne: boolean;
  bus: boolean;
  lodging: boolean;
  notes: string;
}

export interface AdminInvitation extends Omit<AdminInvitationInput, "code"> {
  code: string;
  response: RsvpResponse | null;
  respondedAt: string | null;
}

export type AdminErrorKind = "unauthorized" | "rate_limited" | "invalid" | "network" | "server" | "not_found";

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

export interface AdminApi {
  login(password: string): Promise<{ token: string; expiresAt: number }>;
  list(token: string): Promise<{ invitations: AdminInvitation[]; eventCode: string | null; generatedAt: string }>;
  save(token: string, input: AdminInvitationInput): Promise<AdminInvitation>;
  remove(token: string, code: string): Promise<void>;
  history(token: string, code: string): Promise<HistoryEntry[]>;
}
