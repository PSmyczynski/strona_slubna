/**
 * Struktura DOM koperty (warstwy jak w makiecie burgund.html v2) — bez geometrii i bez animacji.
 * Na kopercie tylko powitanie (na kieszeni, jak linia adresata), pieczęć i „Otwórz zaproszenie” — bez imion pary i daty.
 */
import { copy } from "../copy";
import { bindOrphans, type Greeting } from "./text";

export interface Sender {
  names: [string, string];
  /** "18 · 08 · 2028" */
  date: string;
}

export interface EnvelopeParts {
  stage: HTMLElement;
  light: HTMLElement;
  /** warstwy koperty poruszane razem przez „kamerę” (kolejność jak w makiecie) */
  layers: HTMLElement[];
  eShadow: HTMLElement;
  back: HTMLElement;
  flapWrap: HTMLElement;
  flap: HTMLElement;
  faceFront: HTMLElement;
  faceBack: HTMLElement;
  flapTex: HTMLElement;
  flapBackTex: HTMLElement;
  shadeFront: HTMLElement;
  shadeBack: HTMLElement;
  toText: HTMLElement;
  toScript: HTMLElement;
  toCaps: HTMLElement;
  /** pudełko przycinające kartę na dolnej krawędzi koperty (porusza się jak warstwy koperty) */
  cardClip: HTMLElement;
  card: HTMLElement;
  cardShadow: HTMLElement;
  front: HTMLElement;
  frontTex: HTMLElement;
  seams: SVGSVGElement;
  bottom: HTMLElement;
  bottomTex: HTMLElement;
  flapShadow: HTMLElement;
  cast: HTMLElement;
  textLayer: HTMLElement;
  seal: HTMLButtonElement;
  sealIn: HTMLElement;
  sShadow: HTMLImageElement;
  sLeft: HTMLImageElement;
  sRight: HTMLImageElement;
  sWhole: HTMLImageElement;
  crumbs: HTMLImageElement[];
  hint: HTMLButtonElement;
  skip: HTMLButtonElement | null;
}

const SKELETON = `
  <div class="env-bg"></div>
  <div class="env-light"></div>
  <div class="env-layer env-eshadow"></div>
  <div class="env-layer env-back"><div class="env-tex"></div></div>
  <div class="env-layer env-flapwrap">
    <div class="env-flap">
      <div class="env-face env-face--back"><div class="env-tex env-lining"></div><div class="env-shade env-shade--back"></div></div>
      <div class="env-face env-face--front">
        <div class="env-tex"></div>
        <div class="env-shade env-shade--front"></div>
      </div>
    </div>
  </div>
  <div class="env-cardclip"><div class="env-card" aria-hidden="true" inert><div class="env-card__shadow"></div></div></div>
  <div class="env-layer env-front"><div class="env-tex"></div><svg class="env-seams" aria-hidden="true"></svg></div>
  <div class="env-layer env-bottom"><div class="env-tex"></div></div>
  <div class="env-layer env-flapshadow"><div class="env-cast"></div></div>
  <div class="env-layer env-textlayer">
    <div class="env-txt env-to"><span class="env-to__script"></span> <span class="env-to__caps"></span></div>
  </div>
  <button type="button" class="env-seal">
    <span class="env-seal__in">
      <img class="env-seal__shadow" alt="" draggable="false">
      <img class="env-seal__left" alt="" draggable="false">
      <img class="env-seal__right" alt="" draggable="false">
      <img class="env-seal__whole" alt="" draggable="false">
    </span>
    <img class="env-seal__crumb" alt="" draggable="false">
    <img class="env-seal__crumb" alt="" draggable="false">
    <img class="env-seal__crumb" alt="" draggable="false">
    <img class="env-seal__crumb" alt="" draggable="false">
  </button>
  <button type="button" class="env-hint" tabindex="-1" aria-hidden="true"></button>
`;

export interface BuildOptions {
  greeting: Greeting;
  initials: string;
  showSkip: boolean;
  /** katalog z obrazami koperty, zakończony „/” */
  assets: string;
}

export function buildEnvelope(o: BuildOptions): EnvelopeParts {
  const stage = document.createElement("div");
  stage.className = "env-stage";
  stage.setAttribute("role", "dialog");
  stage.setAttribute("aria-modal", "true");
  stage.setAttribute("aria-label", copy.envelope.dialogLabel(o.initials));
  stage.tabIndex = -1;
  stage.innerHTML = SKELETON;

  const q = <T extends Element = HTMLElement>(sel: string) => stage.querySelector(sel) as T;

  // teksty dla gości z src/copy.ts, z arkusza i konfiguracji — zawsze przez textContent / atrybuty
  q(".env-seal").setAttribute("aria-label", copy.envelope.open);
  q(".env-hint").textContent = copy.envelope.hint;
  const toScript = q(".env-to__script");
  const toCaps = q(".env-to__caps");
  toScript.textContent = o.greeting.script;
  toCaps.textContent = bindOrphans(o.greeting.caps);
  if (!o.greeting.script) toScript.hidden = true;

  const img = (sel: string, file: string) => {
    const el = q<HTMLImageElement>(sel);
    el.src = o.assets + file;
    return el;
  };
  const crumbs = [...stage.querySelectorAll<HTMLImageElement>(".env-seal__crumb")];
  crumbs.forEach((c, i) => (c.src = `${o.assets}seal-crumb-${i + 1}.webp`));

  let skip: HTMLButtonElement | null = null;
  if (o.showSkip) {
    skip = document.createElement("button");
    skip.type = "button";
    skip.className = "env-skip";
    skip.textContent = copy.envelope.skip;
    stage.append(skip);
  }

  const eShadow = q(".env-eshadow"), back = q(".env-back"), flapWrap = q(".env-flapwrap"), front = q(".env-front");
  const bottom = q(".env-bottom"), flapShadow = q(".env-flapshadow"), textLayer = q(".env-textlayer");

  return {
    stage,
    light: q(".env-light"),
    layers: [eShadow, back, flapWrap, front, bottom, flapShadow, textLayer],
    eShadow, back, flapWrap,
    flap: q(".env-flap"),
    faceFront: q(".env-face--front"),
    faceBack: q(".env-face--back"),
    flapTex: q(".env-face--front > .env-tex"),
    flapBackTex: q(".env-lining"),
    shadeFront: q(".env-shade--front"),
    shadeBack: q(".env-shade--back"),
    toText: q(".env-to"),
    toScript, toCaps,
    cardClip: q(".env-cardclip"),
    card: q(".env-card"),
    cardShadow: q(".env-card__shadow"),
    front,
    frontTex: q(".env-front > .env-tex"),
    seams: q<SVGSVGElement>(".env-seams"),
    bottom,
    bottomTex: q(".env-bottom > .env-tex"),
    flapShadow,
    cast: q(".env-cast"),
    textLayer,
    seal: q<HTMLButtonElement>(".env-seal"),
    sealIn: q(".env-seal__in"),
    sShadow: img(".env-seal__shadow", "seal-shadow.webp"),
    sLeft: img(".env-seal__left", "seal-left.webp"),
    sRight: img(".env-seal__right", "seal-right.webp"),
    sWhole: img(".env-seal__whole", "seal.webp"),
    crumbs,
    hint: q<HTMLButtonElement>(".env-hint"),
    skip,
  };
}

/** Karta w kopercie: klon pierwszego ekranu (bez id, fokusu i klas przeznaczonych tylko dla oryginału). */
export function cloneForCard(target: HTMLElement): { hero: HTMLElement; under: HTMLElement } {
  const strip = (el: HTMLElement) => {
    el.removeAttribute("id");
    el.removeAttribute("tabindex");
    el.removeAttribute("data-env-focus");
    el.classList.remove("env-flip-target");
  };
  const hero = target.cloneNode(true) as HTMLElement;
  strip(hero);
  hero.querySelectorAll<HTMLElement>("[id], [tabindex], [data-env-focus]").forEach(strip);
  hero.classList.add("env-card__hero");
  // pod klonem: ta sama sekcja bez treści (prosty brzeg zamiast postrzępionego pod koniec FLIP)
  const under = target.cloneNode(false) as HTMLElement;
  strip(under);
  under.classList.add("env-card__under");
  return { hero, under };
}

/** Karta bez pierwszego ekranu (gdy strona nie podała `target`): papier z imionami i datą. */
export function paperCard(sender: Sender): { hero: HTMLElement; under: HTMLElement } {
  const hero = document.createElement("div");
  hero.className = "env-card__hero env-card__paper";
  const names = document.createElement("div");
  names.className = "env-card__paper-names";
  names.textContent = `${sender.names[0]} & ${sender.names[1]}`;
  const date = document.createElement("div");
  date.className = "env-card__paper-date";
  date.textContent = sender.date;
  hero.append(names, date);
  const under = document.createElement("div");
  under.className = "env-card__under env-card__paper";
  return { hero, under };
}
