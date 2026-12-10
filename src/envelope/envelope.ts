/**
 * Koperta z animacją otwarcia — wywodzi się z makiety design/mockups/burgund.html (Burgund v2); od Task 5 źródłem prawdy
 * jest ten moduł: koperta pozioma 3:2 na komputerze, kwadratowa na telefonie i tablecie pionowo, na niej tylko powitanie,
 * pieczęć i „Otwórz zaproszenie” (bez imion pary i daty — decyzja pary).
 *
 * Strona renderuje się najpierw (pod kopertą), potem `mountEnvelope(root, { target: pierwszyEkran, … })`
 * kładzie kopertę na wierzchu: reszta zawartości `root` dostaje `inert`, przewijanie jest zablokowane.
 * Po kliknięciu pieczęci (albo Enter/spacja) — jak w zaproszeniu z TikToka (blahaus) — zamknięta koperta przechodzi
 * w otwartą kopertę na pierwszym ekranie, a z jej kieszeni po kolei wychodzą karty; potem scena znika z DOM,
 * a fokus trafia na nagłówek pierwszego ekranu.
 *
 * Czego koperta szuka w `target` (pierwszy ekran strony, leży na górze strony):
 *  - `[data-env-pocket]` — kieszeń otwartej koperty, do której jedzie zamknięta koperta (bez niej tylko gaśnie);
 *  - `[data-env-intro="rise|pop|fade"]` — elementy, które pojawiają się po kolei (w kolejności w DOM);
 *  - `[data-envelope-reveal]` (np. „Przewiń”) — ukryte, dopóki koperta jest na ekranie.
 */
import "./envelope.css";
import { buildEnvelope, type EnvelopeParts } from "./dom";
import type { Rect } from "./flip";
import { capsWidth, fitGreeting } from "./fit";
import { CRUMBS, CRUMB_POS, SEAL, computeGeometry, envelopeBox, pocketWidth, type Geometry } from "./layout";
import { hasSeenEnvelope, markEnvelopeSeen } from "./seen";
import { splitGreeting, type Greeting } from "./text";
import { drawSeams, laceStrips, poly } from "./textures";
import { playChoreography, type Player } from "./timeline";

export { PUBLIC_GREETING, splitGreeting, type Greeting } from "./text";
export { hasSeenEnvelope, markEnvelopeSeen } from "./seen";

export interface EnvelopeOptions {
  /** z arkusza („Kochani Anna i Tomek”) albo gotowa para linii (wejście ogólne: PUBLIC_GREETING) */
  greeting: string | Greeting;
  initials: string;
  reducedMotion: boolean;
  /** animacja otwarcia; domyślnie choreografia z timeline.ts. Gdy rzuci wyjątek — koperta po prostu gaśnie. */
  animate?: (el: HTMLElement) => Promise<void>;
  /** pierwszy ekran strony (już wyrenderowany pod kopertą) z kieszenią otwartej koperty; bez niego koperta gaśnie */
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

  // strona pod kopertą: bez fokusu i bez przewijania
  const inerted: Element[] = [];
  for (const el of Array.from(root.children)) {
    if (NO_INERT.has(el.tagName) || el.hasAttribute("inert")) continue;
    el.setAttribute("inert", "");
    inerted.push(el);
  }
  html.classList.remove("env-lit");
  html.classList.add("env-locked");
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
  /** Kieszeń otwartej koperty na pierwszym ekranie względem sceny (cel ruchu koperty). */
  function pocketRect(): Rect | null {
    const pocket = target?.querySelector("[data-env-pocket]");
    if (!pocket) return null;
    const sr = p.stage.getBoundingClientRect(), r = pocket.getBoundingClientRect();
    if (!r.width) return null;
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

    // powitanie: wersaliki mieszczą się w kopercie i między zagięciami dolnej klapki na swojej wysokości; wysokości
    // napisów mierzone po ustawieniu --ew (2–3 przybliżenia: mniejsze wersaliki → inne położenie)
    const hr = document.createRange();
    hr.selectNodeContents(p.hint);
    const hintT = hr.getBoundingClientRect().height, hintH = p.hint.offsetHeight;
    let maxW = box.ew - 2 * Math.max(14, box.ew * 0.07);
    let g!: Geometry;
    for (let i = 0; i < 3; i++) {
      fitGreeting(p, maxW);
      g = computeGeometry(box, { greetH: p.toText.offsetHeight, hintT, hintH });
      const room = pocketWidth(g, g.greetTop + p.toCaps.offsetTop);
      if (capsWidth(p.toCaps) <= room) break;
      maxW = Math.min(maxW, room);
    }
    const { ew, eh, A } = g;

    // przód (skrzydełka z wycięciem V) i dolna klapka
    p.frontTex.style.clipPath = poly([[0, 0], [ew / 2, g.pocket], [ew, 0], [ew, eh], [0, eh]]);
    p.bottomTex.style.clipPath = poly([[0, eh], [ew / 2, g.apex], [ew, eh]]);
    drawSeams(p.seams, ew, eh, g.apex, g.pocket, uid);

    // klapka: trójkąt + koronka wzdłuż obu krawędzi (i jej cień na kopercie)
    p.flap.style.height = `${g.flapH}px`;
    p.flapTex.style.clipPath = poly([[0, 0], [ew, 0], [ew / 2, A]]);
    laceStrips(p.faceFront, ew, A, false);
    laceStrips(p.flapShadow, ew, A, true);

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
      end: () => player?.end ?? null,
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
      // scena jest już przezroczysta (koperta przeszła w kieszeń na stronie) — usunięcie jest niewidoczne
      p.stage.remove();
      html.classList.remove("env-locked", "env-lit");
      inerted.forEach((el) => el.removeAttribute("inert"));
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
          player = playChoreography(p, G, {
            to: pocketRect(),
            intro: target ? [...target.querySelectorAll<HTMLElement>("[data-env-intro]")] : [],
            onLit: () => html.classList.add("env-lit"),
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
