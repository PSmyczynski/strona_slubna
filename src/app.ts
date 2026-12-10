/**
 * Składanie aplikacji: wejście z adresu → strona z informacjami → koperta nad nią.
 *
 * - `/` — strona ogólna: koperta „Zapraszamy na nasz ślub”, w miejscu RSVP komunikat o kodzie QR, bez galerii;
 * - `/?z=KOD` — zaproszenie osobiste: strona renderuje się od razu, zaproszenie z API — koperta z imionami, gdy
 *   odpowiedź przyjdzie (najdłużej ~3 s pod zasłoną w kolorach koperty); wolniejsze API → koperta ogólna, a RSVP
 *   „wczytuje” i uzupełnia się po odpowiedzi; brak zaproszenia → komunikat „Nie znaleźliśmy zaproszenia…”;
 *   API nie odpowiada → informacje z configu, koperta ogólna i komunikat „Nie możemy teraz wczytać zaproszenia…”;
 * - `/?g=KOD` — QR na stołach: bez koperty, tylko powitanie i galeria.
 * Etapy (stageFor z config.date, Europe/Warsaw): koperta tylko `przed`; od dnia wesela strona od razu, sekcje wg
 * visibleSections (miejsce, piosenki, poprawiny, podziękowania); gdy API nie odpowiada od dnia wesela, link osobisty
 * pokazuje sekcje z configu, a moduły dnia same pokazują błąd z ponowieniem.
 * Cała strona ma `noindex, nofollow` w index.html (data i adresy tylko dla zaproszonych); wejścia z kodem dodatkowo przez markNoindex.
 */
import type { Api, Invitation } from "./api/types";
import type { WeddingConfig } from "./config/types";
import { parseEntry } from "./entry/mode";
import { PUBLIC_GREETING, mountEnvelope, type Greeting } from "./envelope/envelope";
import type { MotionSettings } from "./envelope/motion";
import { renderPage, type Page, type RsvpView } from "./page/render";
import { visibleSections, type SectionId } from "./page/sections";
import { stageFor } from "./page/stage";

export interface AppOptions {
  root: HTMLElement;
  search: string;
  config: WeddingConfig;
  api: Api;
  now?: () => Date;
  /** domyślnie z `prefers-reduced-motion`; main.ts podaje też podgląd deweloperski (?motion, ?freeze) */
  motion?: MotionSettings;
  /** tylko podgląd deweloperski (?greeting=…): powitanie na kopercie i na pierwszym ekranie */
  greetingOverride?: string | null;
  /** jak długo czekać na zaproszenie, zanim pokażemy kopertę ogólną (ms) */
  inviteWaitMs?: number;
  /** zatrzymuje to, co na stronie żyje dalej (licznik) — testy */
  signal?: AbortSignal;
}

const INVITE_WAIT_MS = 3000;

type Lookup = { kind: "ok"; invitation: Invitation } | { kind: "unknown" } | { kind: "down" };

async function lookup(api: Api, code: string): Promise<Lookup> {
  try {
    const invitation = await api.getInvitation(code);
    return invitation ? { kind: "ok", invitation } : { kind: "unknown" };
  } catch {
    return { kind: "down" };   // sieć, serwer, zła odpowiedź — strona działa dalej na configu
  }
}

const wait = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

function markNoindex(search: string): void {
  const q = new URLSearchParams(search);
  if (!q.has("z") && !q.has("g")) return;
  let meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "robots";
    document.head.append(meta);
  }
  meta.content = "noindex";
}

function systemReducedMotion(): boolean {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  } catch {
    return false;
  }
}

/** Koperta nad stroną; gdyby sama się nie zbudowała — strona i tak zostaje dostępna. */
async function envelope(root: HTMLElement, page: Page, opts: AppOptions, motion: MotionSettings, greeting: string | Greeting): Promise<void> {
  try {
    await mountEnvelope(root, {
      greeting,
      initials: opts.config.couple.initials,
      reducedMotion: motion.reducedMotion,
      freezeAt: motion.freezeAt,
      target: page.hero,
    });
  } catch {
    root.querySelector(".env-stage")?.remove();
    for (const el of Array.from(root.children)) el.removeAttribute("inert");
    document.documentElement.classList.remove("env-locked", "env-lit");
  } finally {
    page.startReveal();
  }
}

export async function startApp(opts: AppOptions): Promise<void> {
  const { root, search, config: cfg, api } = opts;
  const now = opts.now ?? (() => new Date());
  const motion = opts.motion ?? { reducedMotion: systemReducedMotion(), freezeAt: null };
  const override = opts.greetingOverride || null;
  const entry = parseEntry(search);
  markNoindex(search);

  const stage = stageFor(cfg.date, now());
  const page = renderPage(root, {
    config: cfg,
    event: entry.kind === "event",
    stage,
    now,
    reducedMotion: motion.reducedMotion,
    signal: opts.signal,
  });
  const today = () => now();
  /** moduły dnia (miejsce, piosenki, Jam) — tylko gdy ich sekcja jest widoczna (każdy sam pyta getDay) */
  const day = (ids: SectionId[], code: string, mode: "personal" | "event", defaultFrom: string) => {
    if (ids.includes("seat") || ids.includes("afterParty")) page.showDay({ api, code, mode, stage, defaultFrom });
  };

  if (entry.kind === "event") {
    const ids = visibleSections(cfg, { mode: "event", invitation: null, today: today(), stage });
    page.setVisible(ids);
    if (ids.includes("gallery")) page.showGallery({ code: entry.code, mode: "event", api, authorName: null });
    day(ids, entry.code, "event", "");
    page.startReveal();
    return;
  }

  /** strona ogólna (także: nieznany kod, API nie odpowiada, zaproszenie jeszcze się wczytuje) */
  const showPublic = (rsvp: RsvpView) => {
    page.setVisible(visibleSections(cfg, { mode: "public", invitation: null, today: today(), stage }));
    page.setRsvp(rsvp);
  };
  page.setGreeting(override, false);
  /** koperta tylko przed ślubem; od dnia wesela strona od razu */
  const open = (greeting: string | Greeting): Promise<void> => {
    if (stage === "przed") return envelope(root, page, opts, motion, greeting);
    page.startReveal();
    return Promise.resolve();
  };

  if (entry.kind === "public") {
    showPublic(entry.invalidCode ? { kind: "unknown" } : { kind: "public" });
    return open(override ?? PUBLIC_GREETING);
  }

  const code = entry.code;
  const down = (): RsvpView => ({
    kind: "down",
    retry: () => {
      page.setRsvp({ kind: "loading" });
      void lookup(api, code).then(show);
    },
  });
  /** strona osobista; inv null = od dnia wesela API nie odpowiada (sekcje z configu, moduły dnia pokażą błąd) */
  const showPersonal = (inv: Invitation | null): void => {
    const ids = visibleSections(cfg, { mode: "personal", invitation: inv, today: today(), stage });
    page.setVisible(ids);
    page.setTimelineAfterParty(ids.includes("afterParty"));
    if (ids.includes("gallery")) page.showGallery({ code, mode: "personal", api, authorName: inv?.envelopeName ?? null });
    const from = inv ? new Intl.ListFormat("pl", { type: "conjunction" }).format(inv.people.map((p) => p.name)) : "";
    day(ids, code, "personal", from);
  };
  const apply = (r: Lookup): void => {
    if (r.kind === "ok") {
      const inv = r.invitation;
      page.setGreeting(override ?? inv.envelopeName, inv.people.length === 1 && !inv.plusOne);
      showPersonal(inv);
      // bez afterParty w configu nie ma sekcji ani pytania w RSVP (spec), nawet gdy zaproszenie ma flagę
      page.setRsvp({ kind: "form", invitation: cfg.afterParty ? inv : { ...inv, afterParty: false }, api });
    } else if (r.kind === "unknown") {
      showPublic({ kind: "unknown" });
    } else if (stage === "przed") {
      showPublic(down());
    } else {
      showPersonal(null);
    }
  };
  /** Wynik zapytania na stronę; nic tu nie może zatrzymać koperty ani pojawiania się sekcji (RSVP i galeria łapią
   *  swoje błędy w render.ts — to siatka na resztę). Nigdy nie rzuca, więc i `pending.then(show)` się nie odrzuci. */
  const show = (r: Lookup): void => {
    try {
      apply(r);
    } catch (err) {
      console.error("Nie udało się pokazać zaproszenia", err);
      try {
        showPublic(down());
      } catch {
        // zostaje to, co strona zdążyła pokazać
      }
    }
  };

  showPublic({ kind: "loading" });
  page.setWaiting(true);
  const pending = lookup(api, code);
  const first = await Promise.race([pending, wait(opts.inviteWaitMs ?? INVITE_WAIT_MS)]);
  page.setWaiting(false);
  if (first) show(first);
  else void pending.then(show);   // koperta ogólna teraz, RSVP uzupełni się po odpowiedzi

  const greeting = override ?? (first?.kind === "ok" ? first.invitation.envelopeName : PUBLIC_GREETING);
  return open(greeting);
}
