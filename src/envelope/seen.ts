/** Czy gość widział już kopertę (wtedy pokazujemy „Pomiń”). Odporne na brak localStorage (tryb prywatny). */

const KEY = "np-envelope-seen";

export function hasSeenEnvelope(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function markEnvelopeSeen(): void {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // tryb prywatny / brak miejsca — przy następnej wizycie koperta po prostu nie pokaże „Pomiń”
  }
}
