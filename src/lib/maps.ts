/** Linki Google Maps (bez klucza API): https://developers.google.com/maps/documentation/urls/get-started */
export interface MapPoint {
  name: string;
  lat: number | null;
  lng: number | null;
}

/** Google Maps URLs w przeglądarce na telefonie obsługuje najwyżej 3 punkty pośrednie. */
export const MAX_WAYPOINTS = 3;
const BASE = "https://www.google.com/maps/dir/?api=1";

const where = (p: MapPoint): string => (p.lat !== null && p.lng !== null ? `${p.lat},${p.lng}` : p.name);

export function navUrl(p: MapPoint): string {
  return `${BASE}&${new URLSearchParams({ destination: where(p) })}`;
}

/** Trasa od pierwszego do ostatniego punktu; null, gdy za mało punktów albo za dużo pośrednich. */
export function routeUrl(points: MapPoint[]): string | null {
  if (points.length < 2 || points.length - 2 > MAX_WAYPOINTS) return null;
  const q = new URLSearchParams({ origin: where(points[0]), destination: where(points[points.length - 1]) });
  const mid = points.slice(1, -1);
  if (mid.length > 0) q.set("waypoints", mid.map(where).join("|"));
  return `${BASE}&${q}`;
}
