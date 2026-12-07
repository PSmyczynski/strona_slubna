/** Dzień kalendarzowy w strefie Europe/Warsaw jako RRRR-MM-DD (porównywalny leksykograficznie z datami z configu). */
export function warsawDay(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
