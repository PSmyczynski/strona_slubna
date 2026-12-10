/** Nazwa pliku bez polskich znaków: „Kochani Ania i Łukasz” -> „kochani-ania-i-lukasz”. */
export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}
