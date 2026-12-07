export type EntryMode =
  | { kind: "public"; invalidCode?: true }
  | { kind: "personal"; code: string }
  | { kind: "event"; code: string };

const ALPHABET = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/;

export function normalizeCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 7 || !ALPHABET.test(code)) return null;
  return code;
}

/** Kod wydarzenia (QR na stołach): 8–20 znaków A–Z i cyfry; współdzielone ze stroną panelu. */
const EVENT_CODE = /^[A-Z0-9]{8,20}$/;

export function normalizeEventCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return EVENT_CODE.test(code) ? code : null;
}

export const isValidEventCode = (raw: string): boolean => normalizeEventCode(raw) !== null;

export function parseEntry(search: string): EntryMode {
  const params = new URLSearchParams(search);
  const z = params.get("z");
  if (z !== null) {
    const code = normalizeCode(z);
    return code ? { kind: "personal", code } : { kind: "public", invalidCode: true };
  }
  const g = params.get("g");
  if (g !== null) {
    const code = normalizeEventCode(g);
    if (code) return { kind: "event", code };
  }
  return { kind: "public" };
}
