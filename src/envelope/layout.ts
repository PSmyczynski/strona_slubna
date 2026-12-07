/**
 * Geometria koperty — czyste funkcje (bez DOM). Wywodzi się z `layout()` makiety design/mockups/burgund.html v2;
 * od Task 5 źródłem prawdy jest ten plik (decyzja pary): koperta pozioma 3:2 na komputerze, kwadratowa na telefonie
 * i tablecie pionowo; na kopercie tylko powitanie, pieczęć i „Otwórz zaproszenie” (bez imion pary i daty).
 *
 * Kompozycja (od góry): klapka w kształcie V z koronką, pieczęć na jej czubku (~42 % wysokości) → powitanie na kieszeni
 * jak linia adresata („Kochani” / „ANNA I TOMEK”) → „OTWÓRZ ZAPROSZENIE” przy dolnej krawędzi.
 *
 * Kolejność w przeglądarce: envelopeBox(vw, vh) → ustawienie `--ew` i klasy `--wide` → pomiar wysokości napisów
 * (Measures) → computeGeometry(box, pomiary, prostokąt pierwszego ekranu).
 */
import type { Rect } from "./flip";

/** Pieczęć z generatora (design/assets/seal-meta.json): środek odcisku i zasięg wosku w obrazie PNG/WebP. */
const STAMP = [0.5169, 0.4999] as const;
const WAX = [0.101, 0.114, 0.902, 0.93] as const;
const IMG = 1.3;
export const SEAL = {
  stamp: STAMP,
  /** obraz = 130 % widocznej średnicy wosku D */
  img: IMG,
  /** zasięg wosku w obrazie (x0, y0, x1, y1) */
  wax: WAX,
  /** wosk ponad / pod środkiem odcisku, w jednostkach D */
  waxT: (STAMP[1] - WAX[1]) * IMG,
  waxB: (WAX[3] - STAMP[1]) * IMG,
};

/** Pasek koronki na brzegu klapki: wysokość (px CSS) i położenie krawędzi klapki w pasku. */
export const LACE = { height: 48, top: 8 };

/** Naturalne rozmiary okruchów wosku (px) — rysowane w 1/3 przy pieczęci 176 px. */
export const CRUMBS = [64, 52, 44, 36] as const;
/** Położenie okruchów w pieczęci (ułamki D). */
export const CRUMB_POS = [[0.5, 0.3], [0.47, 0.55], [0.53, 0.7], [0.49, 0.42]] as const;

/** Kwadratowa koperta: 88 % szerokości ekranu, najwyżej 80 % wysokości i 640 px (tablet). */
export const SQUARE = { width: 0.88, height: 0.8, max: 640 };
/** Szerokość karty na telefonie (pionowy pierwszy ekran) — ułamek szerokości koperty. */
export const CARD_PHONE = 0.7;
/** Czubek klapki (i środek pieczęci) — ułamek wysokości koperty, gdy jest miejsce. */
export const FLAP_TIP = 0.42;

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export interface EnvelopeBox {
  vw: number;
  vh: number;
  /** szerokość < 600 px (tło i tempo wysuwania karty jak na telefonie) */
  phone: boolean;
  /** komputer (≥ 960 px i poziomo): koperta 3:2; w pozostałych przypadkach kwadrat */
  wide: boolean;
  ex: number;
  ey: number;
  /** szerokość koperty — jednostka całej kompozycji (`--ew`) */
  ew: number;
  eh: number;
  /** największa wysokość klapki */
  Amax: number;
  /** średnica wosku */
  D: number;
}

export function envelopeBox(vw: number, vh: number): EnvelopeBox {
  const phone = vw < 600;
  const wide = vw >= 960 && vw >= vh;
  if (wide) {
    // komputer: koperta pozioma 3:2 (jak w makiecie)
    const ew = Math.round(Math.min(900, vw * 0.7, vh * 0.63 * 1.5));
    const eh = Math.round(ew / 1.5);
    return {
      vw, vh, phone, wide, ew, eh,
      ex: Math.round((vw - ew) / 2),
      ey: Math.round(vh * 0.56 - eh / 2),
      Amax: eh * 0.45,
      D: Math.round(clamp(eh * 0.33, 128, 196)),
    };
  }
  // telefon i tablet pionowo: kwadratowa koperta jak przedmiot na tle świec
  let side = Math.round(Math.min(vw * SQUARE.width, SQUARE.max));
  if (side > vh * SQUARE.height) side = Math.round(vh * SQUARE.height);
  return {
    vw, vh, phone, wide, ew: side, eh: side,
    ex: Math.round((vw - side) / 2),
    ey: Math.round((vh - side) / 2),
    Amax: side * 0.46,
    D: Math.round(Math.max(72, side * 0.28)),
  };
}

/** Wysokości zmierzone w przeglądarce po ustawieniu `--ew`. */
export interface Measures {
  /** blok powitania (linia odręczna + wersaliki) */
  greetH: number;
  /** wysokość samego tekstu „Otwórz zaproszenie” */
  hintT: number;
  /** wysokość przycisku „Otwórz zaproszenie” (z polem dotyku) */
  hintH: number;
}

export interface CardGeometry {
  /** rozmiar karty = rozmiar pierwszego ekranu (albo okna, gdy go nie ma) */
  W: number;
  H: number;
  /** skala karty w kopercie (jednakowa w obu osiach — karta ma proporcje pierwszego ekranu) */
  s: number;
  x: number;
  yIn: number;
  yOut: number;
  ch: number;
  /** przeciągnięcie przy wysuwaniu */
  over: number;
  /** pierwszy ekran względem sceny (cel FLIP) */
  hx: number;
  hy: number;
  /** czy karta kończy na pierwszym ekranie (FLIP), czy gaśnie */
  flip: boolean;
}

export interface Geometry extends EnvelopeBox {
  A: number;
  waxLow: number;
  /** odstęp między napisami; nad powitaniem (od wosku) — gapTop */
  gap: number;
  gapTop: number;
  padB: number;
  /** głębokość wycięcia kieszeni i czubek dolnej klapki */
  pocket: number;
  apex: number;
  /** wysokość warstwy klapki (trójkąt + koronka pod czubkiem) */
  flapH: number;
  seal: { x: number; y: number; d: number; is: number; ix: number; iy: number };
  /** „Otwórz zaproszenie”: środek w poziomie, góra przycisku (współrzędne sceny) */
  hint: { x: number; y: number };
  /** góra bloku powitania (względem koperty) */
  greetTop: number;
  card: CardGeometry;
  /** kamera cofa się: skala k i punkt (cx, cy), do którego trafia środek górnej krawędzi koperty (px, py) */
  cam: { k: number; cx: number; cy: number; px: number; py: number };
}

export function computeGeometry(box: EnvelopeBox, m: Measures, hero: Rect | null): Geometry {
  const { vw, vh, wide, ex, ey, ew, eh, Amax, D } = box;

  // pion: czubek klapki z pieczęcią (~42 %) → powitanie → „OTWÓRZ ZAPROSZENIE” przy dolnej krawędzi
  const waxLow = D * SEAL.waxB;
  const gap = Math.max(10, ew * 0.034);
  const padB = Math.round(eh * (wide ? 0.07 : 0.075));
  const hintTextTop = eh - padB - m.hintT;
  // nad powitaniem większy odstęp: litery odręczne (K, Z, D) wystają ponad wiersz
  const gapTop = gap + ew * 0.02;
  const room = hintTextTop - gap - m.greetH - gapTop - waxLow;   // najniżej, jak może sięgnąć czubek klapki
  const A = Math.round(clamp(Math.min(eh * FLAP_TIP, room), eh * 0.3, Amax));
  // powitanie w wolnym miejscu między woskiem a podpowiedzią — odrobinę powyżej środka (optycznie)
  const free = hintTextTop - (A + waxLow) - m.greetH;
  const greetTop = Math.round(A + waxLow + Math.max(gapTop, free * 0.45));

  // kieszeń: wycięcie V z tyłu i dolna klapka; czubek dolnej klapki chowa się pod górną (jej zagięcia znikają pod
  // koronką przy pieczęci), więc między zagięciami zostaje szeroki trójkąt na powitanie
  const pocket = A * 0.3;
  const apex = A * 0.62;

  // pieczęć na czubku klapki; obraz przesunięty tak, by środek odcisku trafił w czubek
  const is = D * SEAL.img;
  const seal = {
    x: ex + ew / 2 - D / 2,
    y: ey + A - D / 2,
    d: D,
    is,
    ix: D / 2 - SEAL.stamp[0] * is,
    iy: D / 2 - SEAL.stamp[1] * is,
  };
  const hint = { x: ex + ew / 2, y: Math.round(ey + hintTextTop - (m.hintH - m.hintT) / 2) };

  // karta: rozmiar = pierwszy ekran; w kopercie przeskalowana jednakowo (s) — FLIP bez zniekształceń.
  // Komputer: mieści się w kopercie (≤ 86 % szerokości). Telefon (pionowy pierwszy ekran): szeroka jak prawdziwe
  // zaproszenie (CARD_PHONE szerokości koperty), więc dłuższa niż koperta — dół chowa się za kopertą (pudełko
  // przycinające .env-cardclip kończy się na jej dolnej krawędzi), widać ją dopiero po wysunięciu.
  const W = hero ? hero.width : vw;
  const H = hero ? hero.height : vh;
  const fitIn = (eh - 24) / H;
  const s = Math.min((0.86 * ew) / W, wide ? fitIn : Math.max(fitIn, (CARD_PHONE * ew) / W));
  const cw = W * s;
  const ch = H * s;
  // wysunięta karta: dół zostaje w kieszeni — 58 % karty, ale na telefonie najwyżej 70 % wysokości koperty
  const depth = wide ? ch * 0.58 : Math.min(ch * 0.6, eh * 0.7);
  const card: CardGeometry = {
    W, H, s,
    x: ex + (ew - cw) / 2,
    yIn: ey + Math.round(eh * 0.025),
    yOut: Math.round(ey + depth - ch),
    ch,
    over: Math.round(ch * 0.035),
    hx: hero ? hero.x : 0,
    hy: hero ? hero.y : 0,
    flip: hero !== null,
  };

  // kamera „cofa się”: otwarta klapka (z zapasem 13 % na perspektywę) i wysunięta karta mieszczą się w kadrze;
  // blok wyśrodkowany w pionie, margines min. 16 px
  const topExt = Math.max((A + 30) * 1.13 + 12, ey - card.yOut + card.over + 8);
  const total = topExt + eh;
  const k = clamp((vh - 32) / total, 0.72, 0.88);
  const blockTop = Math.max(16, (vh - k * total) / 2);
  const cam = { k, cx: vw / 2, cy: Math.round(blockTop + k * topExt), px: ex + ew / 2, py: ey };

  return { ...box, A, waxLow, gap, gapTop, padB, pocket, apex, flapH: A + 44, seal, hint, greetTop, card, cam };
}

/** Margines (w poziomie) napisów od zagięć dolnej klapki. */
export const POCKET_INSET = (ew: number) => Math.max(10, ew * 0.03);

/** Szerokość na napis między zagięciami dolnej klapki na wysokości `y` (względem koperty), z marginesem. */
export function pocketWidth(g: Pick<Geometry, "ew" | "eh" | "apex">, y: number): number {
  const half = (Math.max(0, y - g.apex) / (g.eh - g.apex)) * (g.ew / 2);
  return Math.max(0, 2 * (half - POCKET_INSET(g.ew)));
}

/**
 * Pudełko przycinające kartę (współrzędne sceny): dolna krawędź = dół koperty (dół długiej karty schowany „w kopercie”),
 * pozostałe krawędzie daleko poza ekranem. Porusza się jak warstwy koperty (ten sam transform, punkt odniesienia
 * = lewy górny róg koperty: originX/originY względem pudełka); karta w środku ma początek układu w (−left, −top),
 * czyli przy transformacji tożsamościowej współrzędne karty = współrzędne sceny.
 */
export const CLIP_INSET = 2;

export function cardClipBox(g: Pick<Geometry, "vw" | "vh" | "ex" | "ey" | "eh">) {
  // dolna krawędź 2 px nad dołem koperty: krawędzie różnych warstw wygładzają się różnie — bez jasnej kreski pod kopertą
  const left = -g.vw, top = -2 * g.vh - 100;
  return { left, top, width: 3 * g.vw, height: g.ey + g.eh - CLIP_INSET - top, originX: g.ex - left, originY: g.ey - top };
}
