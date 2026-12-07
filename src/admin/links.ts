/** Adresy zaproszeń i kodów QR. siteUrl (z konfiguracji) ma pierwszeństwo przed adresem, pod którym otwarto panel. */

/** Host, spod którego gość nie otworzy linku: localhost, adresy prywatne, *.local. */
export function isLocalHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (h === "localhost" || h === "::1" || h === "[::1]" || h.endsWith(".local")) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h);
  if (!m) return false;
  const a = Number(m[1]), b = Number(m[2]);
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export function siteBase(
  siteUrl: string | null,
  loc: { origin: string; hostname: string; basePath?: string },
): { base: string; local: boolean } {
  if (siteUrl && siteUrl.trim()) {
    const base = siteUrl.trim().replace(/\/+$/, "");
    let host = "";
    try { host = new URL(base).hostname; } catch { /* zły adres: traktujemy jak lokalny poniżej */ }
    return { base, local: host === "" || isLocalHost(host) };
  }
  // bez siteUrl: origin + ścieżka bazowa wdrożenia (np. "/repo/" na github.io), bez końcowego "/"
  const path = (loc.basePath ?? "/").replace(/\/+$/, "");
  return { base: loc.origin.replace(/\/+$/, "") + path, local: isLocalHost(loc.hostname) };
}

export const inviteLink = (base: string, code: string): string => `${base}/?z=${code}`;
export const eventLink = (base: string, eventCode: string): string => `${base}/?g=${encodeURIComponent(eventCode)}`;
