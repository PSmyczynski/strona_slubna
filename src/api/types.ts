export interface RsvpResponse {
  attendance: Record<string, boolean>;
  companion: string | null;
  bus: { wanted: boolean; seats: number; stop: string | null } | null;
  lodging: { wanted: boolean; persons: number; notes: string } | null;
  notes: string;
  submittedAt?: string;
}

export interface Invitation {
  code: string;
  envelopeName: string;
  people: { id: string; name: string }[];
  plusOne: boolean;
  bus: boolean;
  lodging: boolean;
  response: RsvpResponse | null;
}

export interface Photo {
  id: string;
  thumbUrl: string;
  fullUrl: string;
  author: string;
  createdAt: string;
}

export interface Api {
  getInvitation(code: string): Promise<Invitation | null>;
  submitRsvp(code: string, r: RsvpResponse): Promise<{ ok: true; submittedAt: string }>;
  listPhotos(code: string): Promise<Photo[]>;
  uploadPhoto(
    code: string,
    file: { base64: string; mime: "image/jpeg"; author: string },
  ): Promise<Photo>;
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
