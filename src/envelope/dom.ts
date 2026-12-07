/**
 * Struktura DOM koperty (warstwy jak w makiecie burgund.html v2) — bez geometrii i bez animacji.
 * Na kopercie tylko powitanie (na kieszeni, jak linia adresata), pieczęć i „Otwórz zaproszenie” — bez imion pary i daty.
 * Cała koperta leży w `.env-obj` — przy otwarciu przechodzi ona w otwartą kopertę na pierwszym ekranie strony.
 */
import { copy } from "../copy";
import { bindOrphans, type Greeting } from "./text";

export interface EnvelopeParts {
  stage: HTMLElement;
  /** tło sceny (rozmyte róże) */
  bg: HTMLElement;
  /** cała koperta z pieczęcią i napisami (porusza się jako jedna rzecz) */
  obj: HTMLElement;
  /** warstwy koperty ustawiane na prostokącie koperty (kolejność jak w makiecie) */
  layers: HTMLElement[];
  flapWrap: HTMLElement;
  flap: HTMLElement;
  faceFront: HTMLElement;
  flapTex: HTMLElement;
  toText: HTMLElement;
  toScript: HTMLElement;
  toCaps: HTMLElement;
  front: HTMLElement;
  frontTex: HTMLElement;
  seams: SVGSVGElement;
  bottom: HTMLElement;
  bottomTex: HTMLElement;
  flapShadow: HTMLElement;
  seal: HTMLButtonElement;
  sealIn: HTMLElement;
  sShadow: HTMLImageElement;
  sWhole: HTMLImageElement;
  hint: HTMLButtonElement;
  skip: HTMLButtonElement | null;
}

const SKELETON = `
  <div class="env-bg"></div>
  <div class="env-obj">
    <div class="env-layer env-eshadow"></div>
    <div class="env-layer env-back"><div class="env-tex"></div></div>
    <div class="env-layer env-flapwrap">
      <div class="env-flap"><div class="env-face env-face--front"><div class="env-tex"></div></div></div>
    </div>
    <div class="env-layer env-front"><div class="env-tex"></div><svg class="env-seams" aria-hidden="true"></svg></div>
    <div class="env-layer env-bottom"><div class="env-tex"></div></div>
    <div class="env-layer env-flapshadow"></div>
    <div class="env-layer env-textlayer">
      <div class="env-txt env-to"><span class="env-to__script"></span> <span class="env-to__caps"></span></div>
    </div>
    <button type="button" class="env-seal">
      <span class="env-seal__in">
        <img class="env-seal__shadow" alt="" draggable="false">
        <img class="env-seal__whole" alt="" draggable="false">
      </span>
    </button>
    <button type="button" class="env-hint" tabindex="-1" aria-hidden="true"></button>
  </div>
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

  let skip: HTMLButtonElement | null = null;
  if (o.showSkip) {
    skip = document.createElement("button");
    skip.type = "button";
    skip.className = "env-skip";
    skip.textContent = copy.envelope.skip;
    stage.append(skip);
  }

  const flapWrap = q(".env-flapwrap"), front = q(".env-front"), bottom = q(".env-bottom"), flapShadow = q(".env-flapshadow");

  return {
    stage,
    bg: q(".env-bg"),
    obj: q(".env-obj"),
    layers: [q(".env-eshadow"), q(".env-back"), flapWrap, front, bottom, flapShadow, q(".env-textlayer")],
    flapWrap,
    flap: q(".env-flap"),
    faceFront: q(".env-face--front"),
    flapTex: q(".env-face--front > .env-tex"),
    toText: q(".env-to"),
    toScript, toCaps,
    front,
    frontTex: q(".env-front > .env-tex"),
    seams: q<SVGSVGElement>(".env-seams"),
    bottom,
    bottomTex: q(".env-bottom > .env-tex"),
    flapShadow,
    seal: q<HTMLButtonElement>(".env-seal"),
    sealIn: q(".env-seal__in"),
    sShadow: img(".env-seal__shadow", "seal-shadow.webp"),
    sWhole: img(".env-seal__whole", "seal.webp"),
    hint: q<HTMLButtonElement>(".env-hint"),
    skip,
  };
}
