const KEY = "np-admin-session";

export function loadSession(now: number): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
    if (typeof s.token === "string" && typeof s.expiresAt === "number" && s.expiresAt > now) return s.token;
    localStorage.removeItem(KEY);
  } catch {
    /* uszkodzony wpis lub brak dostępu do localStorage */
  }
  return null;
}

export function saveSession(token: string, expiresAt: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, expiresAt }));
  } catch {
    /* tryb prywatny / pełna pamięć — panel działa do zamknięcia karty */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignoruj */
  }
}
