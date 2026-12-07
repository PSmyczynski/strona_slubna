/**
 * Koperta z animacją otwarcia — wywodzi się z makiety design/mockups/burgund.html (Burgund v2); od Task 5 źródłem prawdy
 * jest ten moduł: koperta pozioma 3:2 na komputerze, kwadratowa na telefonie i tablecie pionowo, na niej tylko powitanie,
 * pieczęć i „Otwórz zaproszenie” (bez imion pary i daty — decyzja pary).
 *
 * Strona renderuje się najpierw (pod kopertą), potem `mountEnvelope(root, { target: pierwszyEkran, … })`
 * kładzie kopertę na wierzchu: reszta zawartości `root` dostaje `inert`, przewijanie jest zablokowane.
 * Po kliknięciu pieczęci (albo Enter/spacja) karta — klon `target` — wysuwa się z koperty i płynnie (FLIP)
 * staje się pierwszym ekranem; potem koperta znika z DOM, a fokus trafia na nagłówek pierwszego ekranu.
 *
 * Wymagania wobec `target` (pierwszy ekran strony):
 *  - leży na górze strony i jego style nie zależą od przodków ani od id (klon trafia do sceny koperty, bez id);
 *  - ustawia własną typografię (font, rozmiar, interlinia, kolor) — nie dziedziczy jej z body;
 *  - elementy z `data-envelope-reveal` (np. „Przewiń”) są ukryte, dopóki koperta jest na ekranie, i w klonie.
 */
import "./envelope.css";
import { config } from "../config";
import { buildEnvelope, cloneForCard, paperCard, type EnvelopeParts, type Sender } from "./dom";
import { flipCss, flipTransform, type Rect } from "./flip";
import { capsWidth, fitGreeting } from "./fit";
import { CRUMBS, CRUMB_POS, SEAL, cardClipBox, computeGeometry, envelopeBox, pocketWidth, type Geometry } from "./layout";
import { hasSeenEnvelope, markEnvelopeSeen } from "./seen";
import { envelopeDate, firstName, splitGreeting, type Greeting } from "./text";
import { deckleMask, drawSeams, flapCast, laceStrips, poly } from "./textures";
import { playChoreography, type Player } from "./timeline";

export { PUBLIC_GREETING, splitGreeting, type Greeting } from "./text";
export { hasSeenEnvelope, markEnvelopeSeen } from "./seen";

export interface EnvelopeOptions {
  /** z arkusza („Kochani Anna i Tomek”) albo gotowa para linii (wejście ogólne: PUBLIC_GREETING) */
  greeting: string | Greeting;
  initials: string;
  reducedMotion: boolean;
  /** animacja otwarcia; domyślnie choreografia z makiety. Gdy rzuci wyjątek — koperta po prostu gaśnie. */
  animate?: (el: HTMLElement) => Promise<void>;
  /** pierwszy ekran strony (już wyrenderowany pod kopertą) — cel FLIP karty; bez niego karta gaśnie */
  target?: HTMLElement;
  /** przycisk „Pomiń”; domyślnie hasSeenEnvelope() */
  showSkip?: boolean;
  /** tylko podgląd deweloperski: otwórz od razu i zatrzymaj animację w tej chwili (ms) */
  freezeAt?: number | null;
}

const ASSETS = `${import.meta.env.BASE_URL}img/envelope/`;
const REDUCED_FADE_MS = 500;
const FALLBACK_FADE_MS = 300;
const NO_INERT = new Set(["SCRIPT", "STYLE", "LINK", "TEMPLATE", "NOSCRIPT"]);

let uidCounter = 0;

/** Karta zastępcza (bez pierwszego ekranu): imiona pary i data z konfiguracji. */
function defaultSender(): Sender {
  return {
    names: [firstName(config.couple.bride), firstName(config.couple.groom)],
    date: envelopeDate(config.date),
  };
}

function px(el: HTMLElement, x: number, y: number, w?: number, h?: number): void {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
  if (h !== undefined) el.style.height = `${h}px`;
}

/** Przenikanie sceny (ograniczony ruch, „Pomiń”, awaryjnie). Bez Web Animations API — od razu. */
function fadeOut(el: HTMLElement, ms: number): Promise<void> {
  if (typeof el.animate !== "function") return Promise.resolve();
  try {
    const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "ease", fill: "forwards" });
    const safety = new Promise<void>((r) => setTimeout(r, ms + 150));
    return Promise.race([a.finished.then(() => undefined, () => undefined), safety]);
  } catch {
    return Promise.resolve();
  }
}

export function mountEnvelope(root: HTMLElement, opts: EnvelopeOptions): Promise<void> {
  const greeting = typeof opts.greeting === "string" ? splitGreeting(opts.greeting) : opts.greeting;
  const target = opts.target ?? null;
  const p: EnvelopeParts = buildEnvelope({
    greeting, initials: opts.initials,
    showSkip: opts.showSkip ?? hasSeenEnvelope(),
    assets: ASSETS,
  });
  const uid = `env${++uidCounter}`;
  const html = document.documentElement;

  let card: { hero: HTMLElement; under: HTMLElement } = { hero: document.createElement("div"), under: document.createElement("div") };
  let deckleKey = "";
  const refreshCard = () => {
    card.hero.remove();
    card.under.remove();
    card = target ? cloneForCard(target) : paperCard(defaultSender());
    p.card.append(card.under, card.hero);
    deckleKey = "";
  };
  try {
    refreshCard();
  } catch {
    // klon się nie udał — spróbujemy jeszcze raz przy otwarciu (tam wyjątek kończy się przenikaniem)
  }

  // strona pod kopertą: bez fokusu i bez przewijania
  const inerted: Element[] = [];
  for (const el of Array.from(root.children)) {
    if (NO_INERT.has(el.tagName) || el.hasAttribute("inert")) continue;
    el.setAttribute("inert", "");
    inerted.push(el);
  }
  html.classList.remove("env-lit");
  html.classList.add("env-locked");
  target?.classList.add("env-flip-target");
  root.append(p.stage);
  p.stage.dataset.state = "closed";
  p.stage.focus({ preventScroll: true });   // fokus w oknie dialogowym (bez obwódki); Tab → pieczęć
  if (window.scrollY) window.scrollTo(0, 0);
  // iOS < 16 przewija stronę mimo overflow: hidden na <html> — gesty na scenie są blokowane (stuknięcia działają)
  const stopScroll = (e: Event) => e.preventDefault();
  p.stage.addEventListener("touchmove", stopScroll, { passive: false });
  p.stage.addEventListener("wheel", stopScroll, { passive: false });

  let G: Geometry | null = null;
  let player: Player | null = null;
  let state: "closed" | "opening" | "done" = "closed";

  /* ---------- geometria (port layout() z makiety) ---------- */
  function sizeCard(c: Geometry["card"]): void {
    for (const el of [card.hero, card.under]) {
      Object.assign(el.style, { position: "absolute", left: "0px", top: "0px", width: `${c.W}px`, height: `${c.H}px`, margin: "0px" });
      el.style.setProperty("min-height", "0px", "important");
    }
    const key = [c.W, c.H, c.s.toFixed(3)].join("x");
    if (key === deckleKey) return;
    deckleKey = key;
    const mask = deckleMask(c.W, c.H, c.s, window.devicePixelRatio || 1);
    if (mask) {
      card.hero.style.setProperty("-webkit-mask-image", `url(${mask})`);
      card.hero.style.setProperty("mask-image", `url(${mask})`);
    }
  }

  /** Pierwszy ekran względem sceny (cel FLIP). */
  function heroRect(): Rect | null {
    if (!target) return null;
    const sr = p.stage.getBoundingClientRect(), r = target.getBoundingClientRect();
    return { x: r.left - sr.left, y: r.top - sr.top, width: r.width, height: r.height };
  }

  /** Układ bez ryzyka: wyjątek → brak geometrii (domyślna animacja przechodzi wtedy w przenikanie). */
  function safeLayout(): Geometry | null {
    try {
      return layout();
    } catch {
      return null;
    }
  }

  function layout(): Geometry | null {
    const stage = p.stage;
    const vw = stage.clientWidth, vh = stage.clientHeight;
    if (!vw || !vh) return null;   // brak układu (np. jsdom) — geometria niepotrzebna
    const box = envelopeBox(vw, vh);
    stage.classList.toggle("env-stage--wide", box.wide);
    stage.style.setProperty("--ew", `${box.ew}px`);   // jednostka całej kompozycji koperty (CSS)
    for (const l of p.layers) px(l, box.ex, box.ey, box.ew, box.eh);

    const hero = heroRect();
    // powitanie: wersaliki mieszczą się w kopercie i między zagięciami dolnej klapki na swojej wysokości; wysokości
    // napisów mierzone po ustawieniu --ew (2–3 przybliżenia: mniejsze wersaliki → inne położenie)
    const hr = document.createRange();
    hr.selectNodeContents(p.hint);
    const hintT = hr.getBoundingClientRect().height, hintH = p.hint.offsetHeight;
    let maxW = box.ew - 2 * Math.max(14, box.ew * 0.07);
    let g!: Geometry;
    for (let i = 0; i < 3; i++) {
      fitGreeting(p, maxW);
      g = computeGeometry(box, { greetH: p.toText.offsetHeight, hintT, hintH }, hero);
      const room = pocketWidth(g, g.greetTop + p.toCaps.offsetTop);
      if (capsWidth(p.toCaps) <= room) break;
      maxW = Math.min(maxW, room);
    }
    const { ew, eh, A } = g;

    // przód (skrzydełka z wycięciem V) i dolna klapka
    p.frontTex.style.clipPath = poly([[0, 0], [ew / 2, g.pocket], [ew, 0], [ew, eh], [0, eh]]);
    p.bottomTex.style.clipPath = poly([[0, eh], [ew / 2, g.apex], [ew, eh]]);
    drawSeams(p.seams, ew, eh, g.apex, g.pocket, uid);

    // klapka: trójkąt + koronka wzdłuż obu krawędzi; perspektywa z oka widza (środek ekranu)
    p.flap.style.height = `${g.flapH}px`;
    p.flapWrap.style.perspective = "1200px";
    p.flapWrap.style.perspectiveOrigin = `${ew / 2}px ${vh / 2 - g.ey}px`;
    const tri = poly([[0, 0], [ew, 0], [ew / 2, A]]);
    for (const el of [p.flapTex, p.flapBackTex, p.shadeFront, p.shadeBack]) el.style.clipPath = tri;
    laceStrips(p.faceFront, ew, A, false);
    laceStrips(p.faceBack, ew, A, false);
    laceStrips(p.flapShadow, ew, A, true);
    flapCast(p.cast, ew, A);

    // pieczęć na czubku klapki
    px(p.seal, g.seal.x, g.seal.y, g.D, g.D);
    p.seal.style.setProperty("--is", `${g.seal.is}px`);
    p.seal.style.setProperty("--ix", `${g.seal.ix}px`);
    p.seal.style.setProperty("--iy", `${g.seal.iy}px`);
    p.crumbs.forEach((c, i) => {
      const w = (CRUMBS[i] / 3) * (g.D / 176);
      c.style.width = `${w}px`;
      c.style.height = `${w}px`;
      c.style.left = `${CRUMB_POS[i][0] * g.D - w / 2}px`;
      c.style.top = `${CRUMB_POS[i][1] * g.D - w / 2}px`;
    });

    // powitanie na kieszeni pod woskiem, „OTWÓRZ ZAPROSZENIE” przy dolnej krawędzi
    p.toText.style.top = `${g.greetTop}px`;
    px(p.hint, g.hint.x, g.hint.y);

    // karta: rozmiar = pierwszy ekran; w kopercie przeskalowana. Leży w pudełku przycinającym na dole koperty,
    // ustawionym tak, by przy tożsamościowej transformacji współrzędne karty były współrzędnymi sceny.
    const c = g.card, b = cardClipBox(g);
    px(p.cardClip, b.left, b.top, b.width, b.height);
    p.cardClip.style.transformOrigin = `${b.originX}px ${b.originY}px`;
    px(p.card, -b.left, -b.top, c.W, c.H);
    const natural = { x: 0, y: 0, width: c.W, height: c.H };
    p.card.style.transform = flipCss(flipTransform(natural, { x: c.x, y: c.yIn, width: c.W * c.s, height: c.H * c.s }));
    sizeCard(c);
    return g;
  }

  let raf = 0;
  const onResize = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (state === "closed") G = safeLayout();
    });
  };
  G = safeLayout();
  window.addEventListener("resize", onResize);
  document.fonts?.ready.then(() => {
    if (state === "closed") G = safeLayout();
  });

  if (import.meta.env.DEV) {
    // podgląd deweloperski (test nachodzenia, zrzuty): geometria i stan koperty
    (window as unknown as Record<string, unknown>).__envelope = {
      geometry: () => G,
      seal: SEAL,
      timeline: () => player?.timeline ?? null,
      state: () => (state === "done" ? "done" : p.stage.dataset.state),
    };
  }

  return new Promise<void>((resolve) => {
    function finish(): void {
      if (state === "done") return;
      state = "done";
      player?.cancel();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      // karta leży dokładnie na pierwszym ekranie i wygląda tak samo — usunięcie sceny jest niewidoczne
      p.stage.remove();
      html.classList.remove("env-locked", "env-lit");
      inerted.forEach((el) => el.removeAttribute("inert"));
      if (target) {
        // will-change zdjęte chwilę po podmianie (nie w tej samej klatce — bez przeskoku wygładzania tekstu);
        // inaczej pierwszy ekran zostałby na stałe osobną warstwą i blokiem zawierającym dla position: fixed
        let dropped = false;
        const drop = () => {
          if (dropped) return;
          dropped = true;
          target.classList.remove("env-flip-target");
        };
        requestAnimationFrame(() => requestAnimationFrame(drop));
        setTimeout(drop, 120);
      }
      try {
        const heading = (target ?? root).querySelector<HTMLElement>("[data-env-focus], h1");
        if (heading) {
          if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
          heading.setAttribute("data-env-focus", "");
          heading.focus({ preventScroll: true });
        }
      } catch {
        // fokus to udogodnienie — nie może zatrzymać strony
      }
      markEnvelopeSeen();
      resolve();
    }

    async function quickExit(ms: number): Promise<void> {
      await fadeOut(p.stage, ms);
      finish();
    }

    async function open(): Promise<void> {
      if (state !== "closed") return;
      state = "opening";
      p.stage.dataset.state = "opening";
      if (p.skip) p.skip.disabled = true;
      if (opts.reducedMotion) return quickExit(REDUCED_FADE_MS);
      const play =
        opts.animate ??
        (() => {
          if (!G) throw new Error("Brak geometrii koperty");
          player = playChoreography(p, G, () => html.classList.add("env-lit"), () => {
            if (window.scrollY) window.scrollTo(0, 0);
            return heroRect();
          });
          if (opts.freezeAt != null) {
            player.freeze(opts.freezeAt);
            p.stage.dataset.state = "frozen";
          }
          return player.finished;
        });
      try {
        // przygotowanie też w try: każdy wyjątek kończy się przenikaniem, nigdy zablokowaną stroną
        if (window.scrollY) window.scrollTo(0, 0);
        refreshCard();
        G = layout();
        p.stage.classList.add("env-stage--anim");
        await play(p.stage);
      } catch {
        player?.cancel();
        player = null;
        await fadeOut(p.stage, FALLBACK_FADE_MS);
      }
      finish();
    }

    p.seal.addEventListener("click", () => void open());
    p.hint.addEventListener("click", () => void open());
    p.skip?.addEventListener("click", () => {
      if (state !== "closed") return;
      state = "opening";
      void quickExit(FALLBACK_FADE_MS);
    });

    if (opts.freezeAt != null) {
      // podgląd: otwórz po załadowaniu czcionek i obrazów pieczęci (pomiary jak w prawdziwym kliknięciu)
      const imgs = [p.sWhole, p.sLeft, p.sRight, p.sShadow, ...p.crumbs].map((i) => i.decode().catch(() => undefined));
      void Promise.all([document.fonts?.ready, ...imgs]).then(() => open());
    }
  });
}
